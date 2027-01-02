import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createHandler } from '../functions/ppk/app.mjs';

const model = globalThis.PPKInventoryModel;
const sha = async value => Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))).toString('hex');
const tokens = {admin:'a'.repeat(64),player:'b'.repeat(64),other:'c'.repeat(64)};
const profile = {neuro:false,name:'Ася',callSign:'Май',age:27,role:'Механик',weight:60,height:170,race:'Человек',bio:'Только владельцу'};
const injuries = [{part:'leftForearm',kind:'cut',severity:2,note:''}];

async function fixture() {
  const adminTag = crypto.randomUUID();
  const data = {
    settings:[{id:1,admin_login:'owner',admin_verifier:adminTag}],
    sessions:[
      {uid:0,digest:await sha(tokens.admin),admin_tag:await sha(adminTag),expires:2e10},
      {uid:3,epoch:1,digest:await sha(tokens.player),expires:2e10},
      {uid:4,epoch:1,digest:await sha(tokens.other),expires:2e10},
    ],
    accounts:[
      {id:3,removed:false,active:true,epoch:1,login:'alice123',display_name:'Ася'},
      {id:4,removed:false,active:true,epoch:1,login:'eve456',display_name:'Ива'},
    ],
    tasks:[],applications:[],enrollment_settings:[{id:1,version:4,config:globalThis.PPKEnrollment.defaults}],
    archive:[],evo_characters:[],evo_documents:[],evo_demo:[{uid:3}],
  };
  function match(row, query) {
    return Object.entries(query).every(([key,filter])=>{
      if (key==='select' || key==='order') return true;
      if (filter==='not.is.null') return row[key]!=null;
      if (filter.startsWith('eq.')) return String(row[key])===filter.slice(3);
      if (filter.startsWith('neq.')) return String(row[key])!==filter.slice(4);
      if (filter.startsWith('in.(')) return filter.slice(4,-1).split(',').includes(row[key]);
      if (filter.startsWith('gt.')) return row[key]>Number(filter.slice(3));
      throw new Error('unexpected filter');
    });
  }
  const repo = {
    async select(name,query,all) {
      let rows=data[name];
      if (name==='evo_roster') {
        rows=data.evo_characters.filter(row=>row.accepted && !row.removed && data.accounts.some(a=>a.id===row.uid && a.active && !a.removed))
          .map(({id,profile:p})=>({id,name:p.name,callsign:p.callSign,race:p.race,role:p.role}));
      }
      let result=rows.filter(row=>match(row,query));
      // The public card selects individual JSON fields using PostgREST aliases.
      if(query.select?.includes('->'))result=result.map(row=>Object.fromEntries(query.select.split(',').map(col=>{
        const [alias,path=alias]=col.split(':');
        return [alias,path.split(/->>?/).reduce((item,key)=>item?.[key],row)??null];
      })));
      return structuredClone(all ? result : result.slice(0,1));
    },
    async write(name,method,query,next) {
      if (method==='POST') {
        if (name==='evo_characters' && data[name].some(row=>row.uid===next.uid)) {
          throw Object.assign(new Error('duplicate'),{databaseCode:'23505'});
        }
        const row = {id:crypto.randomUUID(),removed:false,hidden:false,visibility:'visible',...next};
        data[name].push(row);
        return [row];
      }
      assert.equal(method,'PATCH');
      const rows = data[name].filter(row=>match(row,query));
      for (const row of rows) Object.assign(row,next);
      return rows;
    },
    async rpc(name,args) {
      if (name==='limit') return true;
      if (name==='evo_credentials') return [{uid:3,login:'alice123',password:'only-in-admin'}];
      if (name==='evo_reset_demo') {
        assert.equal(args.p_uid,3);
        assert.match(args.p_verifier,/^[a-f0-9]{32}:[a-f0-9]{64}$/);
        assert.match(args.p_password,/^[a-f0-9]{32}$/);
        return [{id:3,login:'alice123'}];
      }
      throw new Error('unexpected rpc');
    },
  };
  const handle = createHandler({},repo);
  async function send(path,who,body,status=200) {
    const headers={'Content-Type':'application/json'};
    if (who) headers.Authorization = 'Bearer '+tokens[who];
    const request = new Request('https://example.test/functions/v1/ppk/'+path,{
      headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
    });
    const response = await handle(request);
    if (status === null) return response.status;
    assert.equal(response.status,status,path);
    assert.equal(response.headers.get('Cache-Control'),'private, no-store');
    if(response.headers.get('Content-Type')==='application/octet-stream'){
      assert.equal(response.headers.get('Content-Encoding'),null);
      assert.equal(response.headers.get('X-Content-Type-Options'),'nosniff');
      return new Uint8Array(await response.arrayBuffer());
    }
    return response.json();
  }
  return {data,send,repo};
}

test('archive hides and restores the public edition without publishing its separate draft', async ()=>{
  const {send} = await fixture();
  const post = (body,status)=>send('admin/archive','admin',body,status);
  const base = {id:'world',command:'мир',title:'Остров',blocks:[{type:'text',text:'Исходный текст'}]};
  await post({...base,version:0,action:'publish'},201);
  await post({...base,version:1,action:'draft',title:'Закрытый черновик'});
  const hide={id:'world',version:2,action:'hide'};
  await send('admin/archive','player',hide,403);
  await send('admin/archive',null,hide,401);
  assert.equal((await post(hide)).record.status,'hidden');
  await post(hide,409);
  assert.deepEqual(await send('archive'),{records:[],hiddenIds:['world']});
  const restored = await post({id:'world',version:3,action:'restore'});
  assert.equal(restored.record.status,'changes');
  assert.equal(restored.record.title,'Закрытый черновик');
  assert.equal((await send('archive')).records[0].title,'Остров');
  assert.equal((await post({id:'world',version:4,action:'delete'})).record.status,'deleted');
  assert.deepEqual(await send('archive'),{records:[],hiddenIds:['world']});
  await post({...base,version:5,action:'publish'},409);
  assert.equal((await post({id:'world',version:5,action:'restore'})).record.status,'changes');
  assert.equal((await send('archive')).records[0].title,'Остров');
});
test('deleting a draft and restoring it never makes it public', async ()=>{
  const {send} = await fixture();
  const post = (body,status)=>send('admin/archive','admin',body,status);
  const {record:{id}} = await post({command:'ледник',title:'Ледник',version:0,action:'draft',blocks:[]},201);
  await post({id,version:1,action:'hide'},409);
  await post({id,version:1,action:'delete'});
  assert.equal((await post({id,version:2,action:'restore'})).record.status,'draft');
  assert.deepEqual(await send('archive'),{records:[],hiddenIds:[]});
});

test('EVO access is scoped to the current session, approved status and account activity', async ()=>{
  const {data,send} = await fixture();
  const path='admin/evo/character';
  const base={accountId:3,accepted:false,profile,injuries,version:0,inventory:model.demo()};
  await send('admin/evo',null,null,401);
  await send('admin/evo','player',null,403);
  await send(path,'player',base,403);
  const admin = await send('admin/evo','admin');
  assert.equal(admin.demo.password,'only-in-admin');
  assert.equal(admin.characters.length,2);
  assert.equal(admin.characters[0].version,0);
  assert.equal(admin.characters[0].profile.name,'Ася');
  await send(path,'admin',base,201);
  await send(path,'admin',base,409);
  assert.deepEqual(await send('evo','player'),{roster:[],documents:[],character:null,operator:'Ася',operatorId:3,tasks:[]});
  await send('evo/inventory','player',{version:1,inventory:model.demo()},403);
  await send(path,'admin',{...base,version:1,accepted:true});
  const guest=await send('evo');
  assert.equal(guest.character,null);
  assert.equal(guest.roster.length,1);
  assert.deepEqual(Object.keys(guest.roster[0]).sort(),['callSign','id','name','race','reputation','role','stats']);
  assert.match(guest.roster[0].id,/^[a-f0-9-]{36}$/);
  assert.deepEqual(await send('evo','other'),{...guest,operator:'Ива',operatorId:4});
  const {character}=await send('evo','player');
  assert.deepEqual(character.injuries,[{...injuries[0],severity:1}]);
  assert.deepEqual(character.profile,profile);
  assert.deepEqual(character.inventory,model.demo());
  assert.equal(character.login,undefined);
  assert.match((await send('admin/users/3/reset','admin',{})).password,/^[a-f0-9]{32}$/);
  data.accounts[0].active=false;
  assert.deepEqual(await send('evo','player'),{roster:[],documents:[],character:null,operator:null,operatorId:null,tasks:[]});
  data.settings[0].admin_verifier='changed';
  await send('admin/evo','admin',null,401);
});

test('only legal moves are accepted and stale writes cannot replace a newer character', async ()=>{
  const {send} = await fixture();
  const base={accountId:3,accepted:true,profile,injuries,version:0,inventory:model.demo()};
  await send('admin/evo/character','admin',base,201);
  const path='evo/inventory';
  const moved = model.demo();
  Object.assign(moved.items.find(item=>item.id==='match'),{slot:'main',x:0,y:5});
  const body={version:1,inventory:moved};
  await send(path,'other',body,403);
  await send(path,'admin',body,403);
  await send(path,null,body,401);
  await send(path,'player',{...body,accountId:4},400);
  const changed=structuredClone(body);
  changed.inventory.items.find(item=>item.id==='match').qty=5;
  await send(path,'player',changed,400);
  await send(path,'player',{...body,inventory:model.empty()},400);
  await send(path,'player',{...body,inventory:{...moved,limit:50000}},400);
  const {character}=await send(path,'player',body);
  assert.equal(character.version,2);
  assert.deepEqual(character.inventory,moved);
  assert.deepEqual(character.injuries,[{...injuries[0],severity:1}]);
  await send(path,'player',body,409);
  await send('admin/evo/character','admin',{...base,version:1},409);
});
test('EVO polling skips documents and the standalone shelf never reads private account data',async()=>{
  const {data,send,repo}=await fixture();
  const entry={id:crypto.randomUUID(),title:'Дозор',season:'I',body:'Открытая запись',removed:false,hidden:false,version:1};
  data.evo_documents.push(entry,
    {...entry,id:crypto.randomUUID(),hidden:true,body:'Черновик'},
    {...entry,id:crypto.randomUUID(),removed:true,body:'Снято с публикации'});
  const reads=[],select=repo.select;
  repo.select=async(...args)=>{reads.push(args[0]);return select(...args);};
  for(const who of [null,'player','admin']){
    reads.length=0;
    assert.deepEqual((await send('evo?view=terminal',who)).documents,[]);
    assert(!reads.includes('evo_documents'));
    // Terminals from before the standalone reader still consume the public shelf.
    assert.deepEqual((await send('evo',who)).documents,[
      {id:entry.id,title:entry.title,season:entry.season,text:entry.body}
    ]);
    reads.length=0;
    assert.deepEqual(await send('evo/shelf',who),{
      documents:[{id:entry.id,title:entry.title,season:entry.season,text:entry.body}]
    });
    assert.deepEqual(reads,['evo_documents']);
  }
  await send('evo/shelf',null,{},401);
  await send('evo/shelf','player',{},404);
});

test('invalid sheets fail before insertion, documents support versioned edit and visibility toggles', async ()=>{
  const {send} = await fixture();
  const base={accountId:3,accepted:true,profile,injuries,inventory:model.empty(),version:0};
  for (const delta of [
    {profile:{...profile,age:1.2}},{profile:{...profile,race:'unknown'}},
    {profile:{...profile,name:'',callSign:''}},{injuries:[{...injuries[0],severity:5}]},
    {injuries:Array(129).fill(injuries[0])},{inventory:{...base.inventory,limit:-1}},
  ]) await send('admin/evo/character','admin',{...base,...delta},400);
  const doc = {season:'Сезон 1',title:'Первая смена',text:'Личная запись'};
  const path='admin/evo/document';
  await send(path,'other',{...doc,version:0},403);
  const {document:{id}} = await send(path,'admin',{...doc,version:0},201);
  assert.deepEqual((await send('evo/shelf')).documents,[{id,...doc}]);
  await send(path,'admin',{id,version:1,hidden:true});
  await send(path,'admin',{id,version:1,hidden:false},409);
  assert.deepEqual((await send('evo/shelf')).documents,[]);
  await send(path,'admin',{...doc,id,version:2,text:'Новое описание'});
  assert.deepEqual((await send('evo/shelf')).documents,[]);
  await send(path,'admin',{id,version:3,hidden:false});
  assert.equal((await send('evo/shelf')).documents[0].text,'Новое описание');
});

const saveSheet = 'admin/evo/character';
const offerPath = 'evo/take';
const market = globalThis.PPKMarketModel;
const characterData = inventory => ({accountId:3,accepted:true,version:0,profile,injuries,inventory});
const stock = (inventory,id) => inventory.offers.find(o=>o.id===id)?.stock ?? 0;
const balance = (inventory,id) => inventory.wallet.find(c=>c.id===id).amount;
const testMarket = () => ({...model.empty(),...market.demo()});

test('custom body marks and implants keep their labels, colours and long notes on a private sheet', async ()=>{
  const {send} = await fixture();
  const mark = {part:'rightForearm',kind:'custom',severity:0,label:'Нейропорт',color:'#AaE03F',
    note:'Порт под манжетой.\n'+'Я'.repeat(980)};
  const payload = {...characterData(model.empty()),neuro:true,injuries:[...injuries,mark]};
  for (const delta of [{part:'constructor'},{kind:'toString'},{label:'Я'.repeat(81)},
    {label:'травма\nруки'},{severity:-1},{note:'Я'.repeat(1001)},{color:'url(a)'},{color:['#fa0ace']}]) {
    await send(saveSheet,'admin',{...payload,injuries:[{...mark,...delta}]},400);
  }
  await send(saveSheet,'admin',payload,201);
  assert.deepEqual((await send('evo','player')).character.injuries,payload.injuries);
  assert.doesNotMatch(JSON.stringify(await send('evo','other')),/Нейропорт/);
  await send('evo/inventory','player',{version:1,inventory:payload.inventory,injuries:[]},400);
  await send(saveSheet,'admin',{...payload,version:1,injuries:[]});
  assert.deepEqual((await send('evo','player')).character.injuries,[]);
});

test('a v23 inventory upgrade is deterministic, private and grants starting money only to the pinned demo', async ()=>{
  const {data,send} = await fixture();
  const old = {limit:22000,gear:{pack:'trail',bag:'sling',pouch1:'belt',pouch2:'utility'},items:[
    {id:'match',name:'Спичка',grams:.1,ml:.35,w:1,h:1,qty:3,slot:'left',x:0,y:0,rot:false},
    {id:'rug',name:'Коврик',grams:640,ml:5100,w:6,h:2,qty:1,slot:'outer',x:0,y:0,rot:false},
  ]};
  for (const uid of [3,4]) data.evo_characters.push({
    uid,id:crypto.randomUUID(),removed:false,accepted:true,version:7,profile,injuries,inventory:structuredClone(old),
  });
  const a = (await send('evo','player')).character.inventory;
  const b = (await send('evo','other')).character.inventory;
  const {characters} = await send('admin/evo','admin');
  assert.equal(model.validate(a),'');
  assert.equal(model.validate(b),'');
  assert.deepEqual(characters[0].inventory,a);
  assert.deepEqual(characters[1].inventory,b);
  assert.deepEqual(a.wallet,market.demo().wallet);
  assert.deepEqual(b.wallet,market.empty().wallet);
  assert.deepEqual(b.offers,[]);
  for (const inv of [a,b]) {
    assert.equal(inv.items.find(i=>i.id==='match').qty,3);
    assert.equal(inv.items.find(i=>i.id==='rug').slot,'outer');
    assert.ok(inv.items.some(i=>i.equip==='pack.trail'));
  }
  assert.deepEqual(data.evo_characters[0].inventory,old);
  const {character} = await send(offerPath,'player',{version:7,offerId:'find-matches'});
  assert.equal(stock(character.inventory,'find-matches'),0);
  assert.deepEqual((await send('evo','player')).character,character);
  await send('evo/inventory','player',{version:8,inventory:old},400);
  await send(saveSheet,'admin',{...characterData(old),version:8},400);
  assert.deepEqual((await send('evo','player')).character,character);
  await send('evo/inventory','other',{version:7,inventory:b});
  assert.deepEqual(data.evo_characters[1].inventory,b);
});

test('a buyer cannot forge account, price, balance, currency, item, note or stock in either endpoint', async ()=>{
  const {send,data} = await fixture();
  const original = testMarket();
  const req = {version:1,offerId:'find-matches'};
  await send(saveSheet,'admin',characterData(original),201);
  await send(offerPath,null,req,401);
  await send(offerPath,'admin',req,403);
  await send(offerPath,'other',req,403);
  for (const delta of [{accountId:4},{version:0},{offerId:null},{offerId:'nonexistent'},
    {offerId:'constructor'},{offerId:['find-matches']},{price:0},{qty:90},{currency:'credits'},{inventory:original}]) {
    await send(offerPath,'player',{...req,...delta},400);
  }
  const {character} = await send(offerPath,'player',req);
  assert.deepEqual(character.inventory.wallet,original.wallet);
  assert.equal(character.inventory.items.length,2);
  assert.equal(character.inventory.items[1].slot,'in-'+character.inventory.items[0].id);
  assert.equal(character.inventory.items[1].qty,55);
  assert.equal(character.inventory.items[0].note,original.offers[0].note);
  assert.match(character.inventory.items[0].id,/^[a-f0-9-]{36}$/);
  await send(offerPath,'player',{...req,version:2},400);
  for (const forge of [
    i=>i.wallet[0].amount++,i=>i.wallet[0].name='Подмена',i=>i.wallet.pop(),
    i=>i.offers[0].stock++,i=>i.offers[0].price=0,i=>i.offers[0].currency='credits',
    i=>i.items[0].note='Фальшивка',i=>i.items[0].grams=100,i=>i.items[0].equip='pack.trail',
    i=>i.items[0].id='other',i=>i.items.push(i.items[0]),i=>delete i.wallet,i=>delete i.offers,
  ]) {
    const inventory = structuredClone(character.inventory);
    forge(inventory);
    await send('evo/inventory','player',{version:2,inventory},400);
  }
  assert.deepEqual((await send('evo','player')).character,character);
  data.evo_characters[0].accepted=false;
  await send(offerPath,'player',{version:2,offerId:'store-light'},403);
  data.accounts[0].active=false;
  await send(offerPath,'player',{version:2,offerId:'store-light'},401);
});

test('loot and sales commit once, even when two requests read the same version before writing', async ()=>{
  const {send,repo} = await fixture();
  const inventory = {...model.demo(),...market.demo()};
  await send(saveSheet,'admin',characterData(inventory),201);
  const original = repo.write;
  let writes = 0;
  let release;
  const ready = new Promise(resolve=>{ release=resolve; });
  repo.write = async (...args)=>{
    if (args[0]==='evo_characters' && args[1]==='PATCH') {
      if (++writes===2) release();
      await ready;
    }
    return original(...args);
  };
  const buy = {version:1,offerId:'store-ration'};
  const statuses = await Promise.all([send(offerPath,'player',buy,null),send(offerPath,'player',buy,null)]);
  assert.deepEqual(statuses.sort(),[200,409]);
  const {character} = await send('evo','player');
  assert.equal(character.version,2);
  assert.equal(character.inventory.items.length,inventory.items.length+4);
  const ration=character.inventory.items.find(i=>i.name==='Сухой паёк'&&!inventory.items.some(o=>o.id===i.id));
  assert.equal(character.inventory.items.filter(i=>i.slot==='in-'+ration.id).length,3);
  assert.equal(balance(character.inventory,'talon'),205);
  assert.equal(balance(character.inventory,'credits'),65);
  assert.equal(stock(character.inventory,'store-ration'),2);
  await send(offerPath,'player',buy,409);
  await send(saveSheet,'admin',{...characterData(inventory),version:1},409);
  const paid = (await send(offerPath,'player',{version:2,offerId:'store-light'})).character;
  assert.equal(balance(paid.inventory,'credits'),45);
  assert.equal(balance(paid.inventory,'talon'),205);
  assert.equal(stock(paid.inventory,'store-light'),0);
  assert.equal(paid.inventory.items.length,inventory.items.length+5);
  assert.equal(model.validate(paid.inventory),'');
  assert.deepEqual(paid.injuries,[{...injuries[0],severity:1}]);
  assert.deepEqual(paid.profile,profile);
  assert.deepEqual((await send('admin/evo','admin')).characters[0].inventory,paid.inventory);
});

test('invalid offers are rejected and failed packing or payment never changes the sheet', async ()=>{
  const {send} = await fixture();
  for (const change of [
    i=>i.wallet.push(i.wallet[0]),i=>i.wallet[0].amount=-1,i=>i.wallet[0].amount=2.3,i=>i.wallet[0].color='red',
    i=>i.offers[0].currency='none',i=>i.offers[0].stock=0,i=>i.offers[0].price=-5,i=>i.offers[0].qty=0,
    i=>i.offers.push(i.offers[0]),i=>i.offers[0].id='__proto__',i=>i.offers[0].equip='does_not_exist',
  ]) {
    const inventory = testMarket();
    change(inventory);
    await send(saveSheet,'admin',characterData(inventory),400);
  }
  const inventory = testMarket();
  inventory.limit=100;
  inventory.wallet[0].amount=34;
  await send(saveSheet,'admin',characterData(inventory),201);
  const {character} = await send('evo','player');
  const unpaid = await send(offerPath,'player',{version:1,offerId:'store-ration'},400);
  assert.match(unpaid.error,/средств/i);
  await send(offerPath,'player',{version:1,offerId:'store-light'},400);
  assert.deepEqual((await send('evo','player')).character,character);
});

test('purchased equipment expands the common grid only when worn and both socks have independent slots', async ()=>{
  const {send} = await fixture();
  const owned = testMarket();
  const template = equip => model.templates.find(i=>i.equip===equip);
  const sock = template('sock');
  for (const [id,name] of [['one','Льняной носок'],['two','Шерстяной носок']]) {
    owned.items.push({...sock,id,name,note:'',qty:1,slot:'main',x:0,y:0,rot:false});
  }
  owned.wallet.push({id:'road',name:'Дорожные',color:'#abcdef',amount:47});
  owned.offers.push({id:'pack-sale',...template('pack.day'),note:'Рюкзак с двумя стропами',qty:1,
    price:40,stock:1,currency:'road'});
  owned.offers.push({id:'axe',name:'Ледоруб',equip:'hand',grams:1350,w:6,h:1,ml:1200,
    note:'',qty:1,stock:1,currency:'talon',price:0});
  await send(saveSheet,'admin',characterData(owned),201);
  const {character} = await send(offerPath,'player',{version:1,offerId:'pack-sale'});
  let inv=character.inventory;
  assert.equal(balance(inv,'road'),7);
  assert.equal(balance(inv,'talon'),240);
  assert.equal(model.measure(inv).count,8);
  const backpack=inv.items.find(i=>i.equip==='pack.day');
  for (const [id,slot] of [[backpack.id,'pack'],['one','sockL'],['two','sockR']]) {
    inv=model.place(inv,inv.items.find(i=>i.id===id),slot).inventory;
  }
  const dressed=(await send('evo/inventory','player',{version:2,inventory:inv})).character;
  assert.deepEqual(dressed.inventory,inv);
  const worn=model.measure(dressed.inventory);
  assert.equal(worn.count,38);
  assert.equal(worn.hooks,2);
  assert.equal(worn.equipped.sockL.name,'Льняной носок');
  assert.equal(worn.equipped.sockR.name,'Шерстяной носок');
  const loot=(await send(offerPath,'player',{version:3,offerId:'axe'})).character.inventory;
  const item=loot.items.find(i=>i.name==='Ледоруб');
  const attached=model.place(loot,item,'outer',{x:1,y:0}).inventory;
  await send('evo/inventory','player',{version:4,inventory:attached});
  const withoutPack=structuredClone(attached);
  withoutPack.items.find(i=>i.id===backpack.id).slot='main';
  await send('evo/inventory','player',{version:5,inventory:withoutPack},400);
  const extraSpace=structuredClone(attached);
  extraSpace.items.find(i=>i.id===item.id).slot='reserve';
  extraSpace.items.find(i=>i.id===item.id).x=0;
  await send('evo/inventory','player',{version:5,inventory:extraSpace},400);
  assert.deepEqual((await send('evo','player')).character.inventory,attached);
});

const E=globalThis.PPKEnrollment,Q=globalThis.PPKQualificationData;
const score=n=>({...Q.blank(),scores:Q.scales.map(()=>n),x:-n,y:n});
function sampleApplication(status='accepted'){
  const scenario=E.defaults.scenarios.find(s=>s.id==='courier');
  const form={...E.blank(),name:'Тест',discord:'fixture',race:'Человек',height:171,age:30,weight:71,
    scenario:scenario.id,assessment:score(3),build:'Среднее',appearance:'Портрет',specialties:['driver'],
    inventory:model.start(22000,scenario.grants)};
  return {uid:3,id:crypto.randomUUID(),version:2,status,form,commission:score(2),comment:'Проверено',scenario};
}
test('GM can freeze a full bag, keep editing and restore all positions, uses and wallet',async()=>{
  const {send,data}=await fixture(),inv=model.demo();
  assert.ok(inv.items.some(i=>i.slot.startsWith('in-')));
  assert.ok(inv.items.some(i=>i.uses));
  const {inventory,...base}=characterData(inv);
  await send(saveSheet,'admin',{...base,inventory},201);
  await send(saveSheet,'admin',{...base,accountId:4,inventory:model.empty()},201);
  const original=structuredClone(data.evo_characters[0].inventory),other=structuredClone(data.evo_characters[1]);
  const freeze={...base,version:1,inventoryAccess:false};
  await send(saveSheet,'player',freeze,403);
  const locked=(await send(saveSheet,'admin',freeze)).character;
  assert.deepEqual(locked.inventory,{...original,locked:true});
  assert.deepEqual(data.evo_characters[0].inventory,{...original,locked:true});
  assert.deepEqual((await send('evo','player')).character.inventory.items,[]);
  await send('evo/inventory','player',{version:2,inventory:inv},403);
  await send('evo/inventory','player',{version:2,inventory:locked.inventory},403);
  await send('evo/take','player',{version:2,offerId:'find-matches'},403);
  assert.ok(model.commitMove(locked.inventory,locked.inventory).error);
  assert.ok(market.take(locked.inventory,'find-matches','x').error);
  await send(saveSheet,'admin',{...freeze,inventoryAccess:true},409);
  await send(saveSheet,'admin',{...base,version:2,inventory:locked.inventory,profile:{...profile,role:'Медик'}});
  const restored=(await send(saveSheet,'admin',{...base,version:3,inventoryAccess:true})).character;
  assert.deepEqual(restored.inventory,original);
  assert.deepEqual((await send('evo','player')).character.inventory,original);
  assert.deepEqual(data.evo_characters[1],other);
  await send(offerPath,'player',{version:4,offerId:'find-matches'});
});
test('a live inventory lock does not weaken the no-gear scenario at registration',()=>{
  const bag=model.start(22000,{},true);
  assert.equal(model.validateStart(bag,22000,{},true),'');
  const full={...bag,items:[{...model.demo().items.find(i=>i.id==='pack')}]};
  assert.equal(model.validate(full),'');
  assert.match(model.validateStart(full,22000,{},true),/заблокирован/);
});
test('public crew card follows the roster and never exposes the underlying application',async()=>{
  const {send,data}=await fixture(),app=sampleApplication(),id=crypto.randomUUID();
  const path='evo/crew?id='+id;
  const account=data.accounts[0];
  const portrait='data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
  assert.ok(E.isImage(portrait));
  app.form.portrait=portrait;
  app.form.assessment.marks=['identity','health','unknown'];
  app.form.assessment.documents={identity:{issuer:'secret',fake:true}};
  data.applications.push(sampleApplication('pending'),app);
  const sheet={id,uid:3,removed:false,accepted:true,profile:{...profile}};
  data.evo_characters.push(sheet);
  await send('evo/crew?id=3',null,null,404);
  await send('evo/crew?id='+crypto.randomUUID(),null,null,404);
  for(const [record,flag] of [[account,'active'],[account,'removed'],[sheet,'accepted'],[sheet,'removed']]){
    record[flag]=!record[flag];await send(path,null,null,404);record[flag]=!record[flag];
  }
  const expected={id,appearance:app.form.appearance,portrait,
    assessment:{scores:score(3).scores,x:-3,y:3,marks:['health','identity']},
    commission:{scores:score(2).scores,x:-2,y:2,marks:[]}};
  assert.deepEqual(await send(path),expected);
  sheet.profile.fileEdits={portrait:'',commission:score(0),comment:'secret',discord:'fixture'};
  sheet.profile.dossier={appearance:'Новый плащ',character:'Секрет'};
  assert.deepEqual(await send(path,'other'),{...expected,portrait:'',appearance:'Новый плащ',
    commission:{scores:score(0).scores,x:0,y:0,marks:[]}});
  sheet.profile.dossier.appearance='';
  sheet.profile.fileEdits={portrait:'https://example.test/a.jpg',assessment:{scores:[0,-10,11,null]},images:[portrait]};
  app.status='revision';
  assert.deepEqual(await send(path),{id,portrait:'',appearance:'',commission:null,
    assessment:{scores:[0,-10,null,null,null,null,null,null],x:null,y:null,marks:[]}});
  assert.doesNotMatch(JSON.stringify(await send('evo?view=terminal')),/portrait|appearance|commission|assessment/);
});
test('independent player and commission overrides are private, versioned and survive legacy edits',async()=>{
  const {send,data}=await fixture(),app=sampleApplication(),original=structuredClone(app);
  data.applications.push(app);
  const before=characterData(model.demo());
  await send(saveSheet,'admin',before,201);
  const file='admin/evo/file?accountId=3';
  await send(file,'player',null,403);
  await send(file,null,null,401);
  assert.equal((await send(file,'admin')).application.comment,app.comment);
  const patch={scenario:'winter',specialties:['medic','driver'],discord:'fixture2',assessment:score(-7),
    commission:{...score(5),marks:['driving'],documents:{driving:{issuer:'Ульм',fake:true}}},comment:'Новая оценка'};
  for(const bad of [{commission:score(11)},{scenario:'no-such-plan'},{images:['bad']},{specialties:['pilot','pilot']},
    {commission:{...score(2),marks:['driving']}},{accountId:4},{discord:'two words'}]){
    await send(saveSheet,'admin',{...before,version:1,filePatch:bad},400);
  }
  await send(saveSheet,'admin',{...before,version:1,filePatch:patch,profile:{...profile,dossier:{build:'Крепкое'}}});
  await send(saveSheet,'admin',{...before,version:1,filePatch:{comment:'Старая версия'}},409);
  const res=await send('enrollment/mine','player');
  assert.equal(res.version,2);
  assert.deepEqual(res.application.commission,patch.commission);
  assert.deepEqual(res.application.form.assessment,patch.assessment);
  assert.equal(res.application.form.discord,patch.discord);
  assert.equal(res.application.comment,patch.comment);
  assert.equal(res.application.scenario.id,'winter');
  assert.deepEqual(res.application.form.specialties,patch.specialties);
  assert.equal(res.application.form.inventory,undefined);
  assert.deepEqual((await send(file,'admin')).application,res.application);
  assert.doesNotMatch(JSON.stringify(await send('evo')),/fixture2|Новая оценка|Крепкое/);
  assert.doesNotMatch(JSON.stringify(await send('evo','player')),/fixture2|Новая оценка/);
  assert.equal((await send('enrollment/mine','other')).application,null);
  await send(saveSheet,'admin',{...before,version:2});
  assert.deepEqual((await send('enrollment/mine','player')).application,res.application);
  assert.deepEqual(data.evo_characters[0].inventory,before.inventory);
  assert.equal(data.evo_characters[0].profile.dossier.build,'Крепкое');
  assert.deepEqual(app,original);
});
test('edits before acceptance keep status, owner, ticket and live character untouched',async()=>{
  for(const status of ['pending','revision','accepted']){
    const {send,data}=await fixture(),app=sampleApplication(status);
    app.ticket_hash='secret';data.applications.push(app);
    const payload={id:app.id,version:2,form:{...app.form,discord:'user2',callSign:'Май'},comment:'Уточнение',
      commission:score(-1),uid:4,login:'other',status:'accepted'};
    const path='admin/enrollment/edit';
    await send(path,'player',payload,403);
    if(status==='accepted'){await send(path,'admin',payload,409);continue;}
    const r=await send(path,'admin',payload);
    assert.equal(r.application.status,status);
    assert.equal(r.application.version,3);
    assert.equal(r.application.accountId,3);
    assert.equal(r.application.ticket_hash,undefined);
    assert.deepEqual(r.application.commission,score(-1));
    assert.equal(app.ticket_hash,'secret');
    assert.equal(app.form.callSign,'Май');
    assert.equal(app.discord,'user2');
    assert.equal(data.evo_characters.length,0);
    await send(path,'admin',payload,409);
  }
});
test('a pending application keeps an unfinished commission review and the candidate’s own scores',async()=>{
  const {send,data}=await fixture(),app=sampleApplication('pending');
  app.commission=null;app.comment='';data.applications.push(app);
  const review=Q.blank();review.scores[0]=6;
  const old=structuredClone(app.form);
  const res=await send('admin/enrollment/edit','admin',{id:app.id,version:app.version,form:old,commission:review,comment:'Проверяем'});
  assert.equal(res.application.status,'pending');
  assert.deepEqual(res.application.commission,review);
  assert.deepEqual(res.application.form,old);
  assert.deepEqual(data.evo_characters,[]);
});
test('a GM can fill a sheet without a past application and change access independently',async()=>{
  const {send,data}=await fixture();
  const bag=model.demo(),{inventory,...base}=characterData(bag);
  const file='admin/evo/file?accountId=3';
  assert.equal((await send(file,'admin')).version,0);
  await send(saveSheet,'admin',{...base,inventory,filePatch:{assessment:score(-8),commission:score(8),comment:'Первая оценка'}},201);
  await send(saveSheet,'admin',{...base,version:1,inventoryAccess:false,filePatch:{comment:'Уточнение'}});
  const owner=(await send('enrollment/mine','player')).application;
  assert.equal(owner.id,null);
  assert.equal(owner.comment,'Уточнение');
  assert.deepEqual(owner.commission,score(8));
  assert.deepEqual(owner.form.assessment,score(-8));
  assert.equal(owner.form.inventory,undefined);
  assert.deepEqual(data.evo_characters[0].inventory,{...bag,locked:true});
  assert.equal(data.applications.length,0);
});

test('season editions: no hidden metadata or streams, private preview, safe versioned editor and per-record switch',async()=>{
  const {data,send,repo}=await fixture();
  const id=crypto.randomUUID(),path='admin/evo/document',title='Полярный день',season='I';
  const story={name:'Север',teaser:'На краю острова',chapters:[{roman:'I',title:'Ветер',ps:['Первый абзац','Второй абзац']}],notes:[{label:'Послание',text:'Исходный текст'}]};
  const binding={pieces:5,sha256:'aa',bytes:490,accent:'#450415',cover:'data:image/webp;base64,CA=='};
  data.evo_documents.push({id,title,season,body:JSON.stringify(story),binding,hidden:true,version:1,removed:false});
  const get=(v,suffix='')=>'evo/edition?id='+id+'&v='+v+suffix;
  const plates=[Uint8Array.of(31,139,8,0,254,255),Uint8Array.of(128,0,254,255)];
  let binaryHits=0;
  repo.editionBytes=async args=>{
    const d=data.evo_documents.find(item=>item.id===args.p_doc);
    if(!d||d.removed||d.version!==args.p_version||d.hidden&&!args.p_admin)return null;
    if(args.p_part===1)throw Error('Legacy plate');
    binaryHits++;
    return plates[args.p_part];
  };
  const encoded=plates.map(bytes=>Buffer.from(bytes).toString('base64'));
  const rpc=repo.rpc;
  repo.rpc=async(name,args)=>{
    if(name==='evo_front'){
      const d=data.evo_documents.find(item=>item.id===args.p_doc);
      if(!d||d.removed||d.version!==args.p_version||d.hidden&&!args.p_admin)return null;
      return {...binding,cacheKey:'21'.repeat(32),frontHash:'23'.repeat(32),
        front:args.p_include?encoded[0]:null,copy:{title,season,story:JSON.parse(d.body)}};
    }
    if(name!=='evo_plate')return rpc(name,args);
    const d=data.evo_documents.find(item=>item.id===args.p_doc);
    if(!d||d.removed||d.version!==args.p_version||d.hidden&&!args.p_admin||args.p_part>1)return null;
    return encoded[args.p_part];
  };
  assert.deepEqual((await send('evo/shelf')).documents,[]);
  for(const who of [null,'player','admin']){
    await send(get(1),who,null,404);
    await send(get(1,'&front=1&admin=true'),who,null,404);
    await send(get(1,'&front=key'),who,null,404);
    await send(get(1,'&part=0&admin=true'),who,null,404);
    await send(get(1,'&part=0&format=bin&admin=true'),who,null,404);
  }
  await send('admin/'+get(1),null,null,401);
  await send('admin/'+get(1,'&part=0&format=bin'),null,null,401);
  await send('admin/'+get(1,'&part=0'),'player',null,403);
  await send('admin/'+get(1,'&part=0&format=bin'),'player',null,403);
  const manifest=await send('admin/'+get(1),'admin');
  assert.equal(manifest.cacheKey,undefined);
  assert.equal((await send('admin/'+get(1,'&front=1'),'admin')).front,encoded[0]);
  await send('admin/'+get(1,'&front=key'),'player',null,403);
  assert.equal(manifest.parts,2);
  assert.deepEqual(manifest.copy.story,story);
  assert.deepEqual(await send('admin/'+get(1,'&format=bin'),'admin'),manifest);
  assert.equal((await send('admin/'+get(1,'&part=1'),'admin')).data,encoded[1]);
  assert.deepEqual(await send('admin/'+get(1,'&part=1&format=bin'),'admin'),plates[1]);
  const save={id,title,season,version:1,story:structuredClone(story)};
  await send(path,'player',save,403);
  await send(path,'admin',{...save,story:{...story,chapters:[]}},400);
  await send(path,'admin',{...save,hidden:false},400);
  await send(path,'admin',{id,title,season,version:1,text:'plain'},400);
  save.story.chapters[0].ps=['Новая строка','С переносом\nвнутри'];
  save.story.notes[0].text='Новая приписка';
  save.story.cover='other';
  const {document}=await send(path,'admin',save);
  assert.equal(document.hidden,true);
  assert.equal(document.story.cover,binding.cover);
  assert.equal(document.story.notes[0].text,'Новая приписка');
  assert.equal(document.version,2);
  await send(path,'admin',save,409);
  await send(path,'admin',{id,version:2,hidden:false});
  const list=(await send('evo/shelf')).documents;
  assert.equal(list.length,1);assert.equal(list[0].story.name,story.name);
  assert.equal(list[0].story.notes,undefined);assert.equal(list[0].story.chapters,undefined);
  assert.equal(list[0].binding,undefined);
  assert.equal((await send(get(3))).copy.story.chapters[0].ps[0],'Новая строка');
  const early=await send(get(3,'&front=1'));
  assert.equal(early.front,encoded[0]);assert.equal(early.frontHash,'23'.repeat(32));
  assert.equal(early.cacheKey,'21'.repeat(32));assert.equal(early.parts,2);
  const grant=await send(get(3,'&front=key'));
  assert.equal(grant.front,undefined);assert.equal(grant.cacheKey,early.cacheKey);
  assert.equal(grant.copy.story.chapters[0].ps[0],'Новая строка');
  await send(get(2,'&front=1'),null,null,404);
  assert.deepEqual(await send(get(3,'&part=0')),{part:0,data:encoded[0]});
  assert.deepEqual(await send(get(3,'&part=0&format=bin')),plates[0]);
  assert.equal(binaryHits,1);
  assert.deepEqual(await send(get(3,'&format=bin&part=1'),'player'),plates[1]);
  await send(get(2,'&part=0&format=bin'),null,null,404);
  await send(get(3,'&part=128&format=bin'),null,null,404);
  await send(get(2,'&part=0'),null,null,404);
  await send(get(3,'&part=-1'),null,null,404);
  await send(path,'admin',{id,version:3,hidden:true});
  await send(get(3,'&part=0'),null,null,404);
  await send(get(4,'&part=0'),null,null,404);
  await send(get(4,'&part=0&format=bin'),null,null,404);
  await send(get(3,'&front=key'),null,null,404);
  await send(get(4,'&front=1'),null,null,404);
  assert.deepEqual((await send('evo/shelf')).documents,[]);
  data.evo_documents[0].removed=true;
  await send('admin/'+get(4),'admin',null,404);
  await send('admin/'+get(4,'&front=1'),'admin',null,404);
  await send('admin/'+get(4,'&part=0&format=bin'),'admin',null,404);
});

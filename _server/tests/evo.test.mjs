import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createHandler } from '../functions/ppk/app.mjs';

const model = globalThis.PPKInventoryModel;
const sha = async value => Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))).toString('hex');
const tokens = {admin:'a'.repeat(64),player:'b'.repeat(64),other:'c'.repeat(64)};
const profile = {name:'Ася',callSign:'Май',age:27,role:'Механик',weight:60,height:170,race:'Человек',bio:'Только владельцу'};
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
      {id:3,active:true,epoch:1,login:'alice123',display_name:'Ася'},
      {id:4,active:true,epoch:1,login:'eve456',display_name:'Ива'},
    ],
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
        rows=data.evo_characters.filter(row=>row.accepted && data.accounts.some(a=>a.id===row.uid && a.active))
          .map(({id,profile:p})=>({id,name:p.name,callsign:p.callSign,race:p.race,role:p.role}));
      }
      const result=rows.filter(row=>match(row,query));
      return structuredClone(all ? result : result.slice(0,1));
    },
    async write(name,method,query,next) {
      if (method==='POST') {
        if (name==='evo_characters' && data[name].some(row=>row.uid===next.uid)) {
          throw Object.assign(new Error('duplicate'),{databaseCode:'23505'});
        }
        const row = {id:crypto.randomUUID(),hidden:false,visibility:'visible',...next};
        data[name].push(row);
        return [row];
      }
      assert.equal(method,'PATCH');
      const rows = data[name].filter(row=>match(row,query));
      for (const row of rows) Object.assign(row,next);
      return rows;
    },
    async rpc(name,args) {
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
    assert.equal(response.status,status,path);
    assert.equal(response.headers.get('Cache-Control'),'private, no-store');
    return response.json();
  }
  return {data,send};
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
  assert.deepEqual(await send('evo','player'),{roster:[],documents:[],character:null});
  await send('evo/inventory','player',{version:1,inventory:model.demo()},403);
  await send(path,'admin',{...base,version:1,accepted:true});
  const guest=await send('evo');
  assert.equal(guest.character,null);
  assert.equal(guest.roster.length,1);
  assert.deepEqual(Object.keys(guest.roster[0]).sort(),['callSign','id','name','race','role']);
  assert.match(guest.roster[0].id,/^[a-f0-9-]{36}$/);
  assert.deepEqual(await send('evo','other'),guest);
  const {character}=await send('evo','player');
  assert.deepEqual(character.injuries,injuries);
  assert.deepEqual(character.profile,profile);
  assert.deepEqual(character.inventory,model.demo());
  assert.equal(character.login,undefined);
  assert.match((await send('admin/users/3/reset','admin',{})).password,/^[a-f0-9]{32}$/);
  data.accounts[0].active=false;
  assert.deepEqual(await send('evo','player'),{roster:[],documents:[],character:null});
  data.settings[0].admin_verifier='changed';
  await send('admin/evo','admin',null,401);
});

test('only legal moves are accepted and stale writes cannot replace a newer character', async ()=>{
  const {send} = await fixture();
  const base={accountId:3,accepted:true,profile,injuries,version:0,inventory:model.demo()};
  await send('admin/evo/character','admin',base,201);
  const path='evo/inventory';
  const moved = model.demo();
  Object.assign(moved.items.find(item=>item.id==='match'),{slot:'right'});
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
  assert.deepEqual(character.injuries,injuries);
  await send(path,'player',body,409);
  await send('admin/evo/character','admin',{...base,version:1},409);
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
  assert.deepEqual((await send('evo')).documents,[{id,...doc}]);
  await send(path,'admin',{id,version:1,hidden:true});
  await send(path,'admin',{id,version:1,hidden:false},409);
  assert.deepEqual((await send('evo')).documents,[]);
  await send(path,'admin',{...doc,id,version:2,text:'Новое описание'});
  assert.deepEqual((await send('evo')).documents,[]);
  await send(path,'admin',{id,version:3,hidden:false});
  assert.equal((await send('evo')).documents[0].text,'Новое описание');
});

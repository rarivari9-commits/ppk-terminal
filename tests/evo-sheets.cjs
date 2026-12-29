// Run with node tests/evo-sheets.cjs. No sessions, account data or network.
'use strict';
const assert=require('node:assert/strict');
globalThis.window=globalThis;
for(const name of ['market-model','inventory-model','qualifications-data','enrollment-model','needs'])
  require('../room/evo/'+name+'.js');

const {PPKEnrollment:M,PPKNeeds:scales}=globalThis;
assert.deepEqual(scales.map(s=>s.key),['satiety','thirst','bladder','fatigue','sleepiness']);
assert.deepEqual(scales.map((s,i)=>s.convert([89,88,87,85,87][i])),[89,12,13,15,13]);
for(const {key,convert,describe} of scales){
  for(const n of [undefined,null,-1,101,0.5,'0',false])assert.equal(convert(n),null);
  for(let n=0;n<=100;n++){
    assert.equal(convert(n),key==='satiety'?n:100-n);
    assert.equal(convert(convert(n)),n);
    assert.equal(describe(n).alert,n<=15?'high':n<=35?'mid':'');
  }
  assert.notEqual(describe(null).text,describe(0).text);
}
const before=M.blank();
const keys=['music','specialty','quotes','equipment'];
for(const k of keys)delete before[k];
assert.deepEqual(M.validate(before),M.validate(M.blank()));
assert.ok(M.validate({...before,money:300}).form);
for(const k of keys){
  assert.ok(M.validate({...before,[k]:{}})[k]);
  assert.ok(M.validate({...before,[k]:'a'.repeat(M.dossierLimits[k]+1)})[k]);
}
const submitted={form:{...before,name:'A',character:'Original',bio:'Old',extra:'Kept',artificial:'Robot'}};
const sheet={profile:{name:'B',race:'Человек',bio:'Revised',dossier:{character:'',equipment:'Test'}},
  inventory:{limit:23000,items:[]}};
const merged=M.currentForm(sheet,submitted);
assert.equal(merged.character,'');
assert.equal(merged.bio,'Revised');
assert.equal(merged.artificial,'');
assert.equal(merged.extra,'Kept');
assert.equal(merged.carry,23);
assert.equal(merged.inventory,sheet.inventory);
assert.equal(submitted.form.character,'Original');
assert.equal(submitted.form.bio,'Old');
assert.equal(M.currentForm(sheet,null).equipment,'Test');
console.log('PASS — EVO-5 readings, legacy forms, optional fields and private sheet overrides');

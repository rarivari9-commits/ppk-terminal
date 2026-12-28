// Check the public seed and the same record/volume codec used by the editor.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
global.window={};
require('../room/viadeyl-records.js');
require('../room/archive.js');
const R=window.PPKRecords, rows=window.PPK_ARCHIVE;
const records=R.prepare(rows,true).map(R.decode);
const ids=new Set(records.map(r=>r.id));
const commands=new Map(R.reserved.map(word=>[R.norm(word),null]));
assert.equal(ids.size,records.length);
for(const [i,r] of records.entries()){
  assert.deepEqual(R.encode(r),rows[i],r.command+' must round-trip in the editor');
  assert(r.title&&r.description&&r.blocks.length);
  assert.equal(r.meta.disks.length,1,r.command);
  assert(R.sections.includes(r.meta.section),r.command);
  assert(r.meta.aliases.length<=12);
  for(const name of [r.command,...r.meta.aliases]){
    const key=R.norm(name);
    assert(key && name.length<=40 && !commands.has(key),'Invalid or duplicate command '+name);
    commands.set(key,r);
  }
  for(const b of r.blocks){
    if(b.type==='link')assert(ids.has(b.target)&&b.target!==r.id,'Bad link in '+r.command);
    if(b.type==='image')assert(b.src,r.command);
  }
}
const tones=fs.readFileSync(path.join(__dirname,'../room/terminal/tones.css'),'utf8');
for(const [id,tone,examples] of [
  ['atlas','default',['мир','аванпосты','пункты','карта','нефтяная вышка','конвои','кус','evo-5','айсум','айсумы','опасности']],
  ['industry','gold',['торговля','талоны','ресурсы','поставки','компании']],
  ['bestiary','ice',['монстры','ураули','мимики','жердяи','колоссы','айсум крабы','животные','растения']]
]){
  assert.equal(R.toneFor(id),tone);
  assert(tones.includes('[data-tone="'+tone+'"]'));
  for(const name of examples){
    const r=commands.get(R.norm(name));
    assert.deepEqual(r?.meta.disks,[id],name);
    assert.equal(R.toneFor(id,r.meta.theme),tone);
  }
}
for(const [name,tone] of Object.entries({чт:'blue',ульм:'green',отщепенцы:'grey',ббм:'red'})){
  assert.equal(R.toneFor('atlas',commands.get(name).meta.theme),tone);
}
const map=fs.readFileSync(path.join(__dirname,'../room/terminal/map.js'),'utf8');
const pins=JSON.parse(map.match(/const sites = (\[[\s\S]*?\])\.map/)[1].replace(/,\s*\]$/,']'));
for(const pin of pins)assert.deepEqual(records.find(r=>r.id===pin[6])?.meta.disks,['atlas'],pin[3]);
// Updating a disk's phosphor must not retag articles or alter their text.
const item={...R.volumes[1],tone:'grey'};
const keep=new Set(records.filter(r=>r.meta.disks.includes(item.id)).map(r=>r.id));
const edit=R.catalogChange(item,records,keep);
const after=R.prepare([...rows,{...edit,version:1}],true);
assert.equal(R.toneFor('industry','default'),'grey');
assert.equal(R.toneFor('industry','red'),'red');
assert.deepEqual(after.map(R.decode),records);
console.log('PASS — '+records.length+' Viadeyl records, '+pins.length+' map entries, links, aliases and disk palettes');

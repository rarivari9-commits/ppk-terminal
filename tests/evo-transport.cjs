// Run with node tests/evo-transport.cjs. Synthetic garage, no account or API.
'use strict';
const assert=require('node:assert/strict');
globalThis.window=globalThis;
require('../room/evo/transport.js');
require('../hangar/geometry.js');
const F=globalThis.PPKFleet,garage=F.empty();
assert.equal(garage.enabled,false);
assert.equal(garage.vehicles.length,0);
const v={id:'a',model:'mt07',location:'Чайнотаун'};
const p={id:'b',vehicle:'',slot:'roof',visual:'survey',location:'ББМ'};
garage.vehicles.push(v);
garage.parts.push(p);
garage.location='Чайнотаун';
assert.ok(F.reason(garage,v,p));
garage.enabled=true;
assert.match(F.reason(garage,v,p),/ББМ/);
assert.ok(F.same('  Бункер большой мамочки ','ББМ'));
assert.ok(!F.same('',''));
assert.ok(!F.same('ББМ','ББМ · склад'));
p.location=garage.location;
assert.equal(F.reason(garage,v,p),'');
assert.ok(F.reason(garage,{...v,model:'custom'},p));
assert.ok(F.reason(garage,{...v,location:'ББМ'},p));
assert.equal(F.visual(garage,v.id).kit,'none');
const order={status:'pending',part:p.id,vehicle:v.id,slot:'roof',id:'order'};
garage.orders.push(order);
assert.ok(F.reason(garage,v,p));
assert.ok(F.reason(garage,v,{...p,id:'other'}));
assert.equal(F.reason(garage,v,p,order.id),'');
order.status='cancelled';p.vehicle=v.id;
garage.parts.push({id:'c',vehicle:v.id,slot:'paint',visual:'blue'});
assert.deepEqual(F.visual(garage,v.id),{kit:'survey',paint:'blue'});
assert.ok(F.reason(garage,{...v,id:'other'},p));
assert.ok(F.reason({...garage,enabled:false},v,p));
assert.equal(F.empty().parts.length,0);
const {bake,maps,shapeKey}=globalThis.PPKGeometry;
require('../hangar/running.js');
require('../hangar/dents.js');
assert.deepEqual(F.damageList(v),[]);
assert.deepEqual(F.damageList({damage:['flatR','unknown','flatR','constructor']}),['flatR']);
assert.match(F.damageName('mt07','flatL'),/гусеница/);
assert.match(F.damageName('rally','flatL'),/шина/);
assert.equal(F.damageUnit.lampR,'electric');
assert.equal(F.damageUnit.ice,'');
assert.equal(shapeKey('', ['ice','lampL','dirt']),'');
assert.equal(shapeKey('panels',['flatR','dentL']),'dentL');
assert.equal(shapeKey('proxy-terrain',['flatL','dentL']),'flatL');
assert.equal(shapeKey('power',['flatL','dentR']),'');
for(const file of ['crane','armor','rally','mt07'])require('../hangar/models/'+file+'.js');
function check(batches,map,ground=false,offset=0){
  let tris=0,nv=0,z=99;
  for(const {p,n,color,i} of batches){
    assert.ok(p.length&&p.length===n.length&&p.length===color.length);
    assert.ok(p.every(Number.isFinite)&&n.every(Number.isFinite));
    assert.ok(color.every(x=>x>=75));
    assert.ok(i.length%3===0&&i.every(k=>Number.isInteger(k)&&k>=0&&3*k<p.length));
    for(let j=2;j<p.length;j+=3)z=Math.min(p[j],z);
    tris+=i.length/3;nv+=p.length/3;
  }
  z+=offset;
  assert.ok(z>=-.02&&(!ground||z<.02),'clearance '+z);
  if(map)assert.equal(atob(maps[map]).length,Math.ceil(nv/2));
  return tris;
}
assert.equal(F.reading('fuel',0),'0 %');
assert.equal(F.reading('motor',null),'Нет данных');
assert.equal(F.reading('capacity',undefined),'Нет данных');
assert.equal(F.reading('load',0),'0 кг');
const individual={crane:'canopy',scout:'optics',apc:'rescue',rally:'snorkel',mt07:'thermal'};
function checkSwap(batches,keys){
  const stripped=new Set();
  for(const {stock,i} of batches){
    if(!stock)continue;
    const target=i.slice();
    for(const enabled of [keys,[keys[0]],[],keys.slice(1),[]]){
      let hidden=0;
      for(const [key,a,b] of stock){
        assert.ok(a>=0&&b<=i.length&&a<b&&a%3===0&&b%3===0);
        if(enabled.includes(key)){hidden+=b-a;stripped.add(key);}
      }
      const n=PPKGeometry.fitIndices(i,target,stock,enabled);
      assert.equal(n,i.length-hidden);
      if(!enabled.length)assert.deepEqual(target,i);
    }
  }
  return stripped;
}
const common={armor:'panels',engine:'power',roof:'rack',cabin:'lamps',drive:'chains',hull:'guard',extra:'supplies'};
for(const model of ['crane','scout','apc','rally','mt07']){
  const vehicle={...v,model},special=individual[model],drive=model==='mt07'?'snowtrack':'terrain';
  const fitted={...common,special};
  const marked={...vehicle,damage:['lampL','dirt']};
  const snapshot=F.appearance(garage,marked);
  assert.deepEqual(snapshot.damage,marked.damage);
  snapshot.damage.pop();
  assert.equal(marked.damage.length,2);
  for(const k of Object.values(individual))assert.equal(F.fits(model,'special',k),k===special);
  for(const k of ['terrain','snowtrack'])assert.equal(F.fits(model,'drive',k),k===drive);
  assert.ok(F.fits(model,'engine','power'));
  if(model!=='mt07')assert.match(F.reason(garage,vehicle,{...p,vehicle:''}),/МТ-07/);
  const g={...garage,parts:Object.entries({...fitted,paint:'blue'}).map(([slot,visual])=>
    ({id:slot,slot,visual,vehicle:v.id,location:v.location}))};
  const before=JSON.stringify(g);
  assert.deepEqual(F.appearance(g,vehicle).parts,fitted);
  for(const part of g.parts){
    assert.equal(F.reason(g,vehicle,part),'');
    const spec=F.appearance(g,vehicle,part);
    if(part.slot==='paint')assert.equal(spec.paint,null);
    else assert.ok(!spec.parts[part.slot]);
  }
  assert.equal(JSON.stringify(g),before);
  for(const cut of [false,true]){
    const map=model+(cut?'Cut':'');
    require('../hangar/models/'+map+'.ao.js');
    const offset=PPKGeometry.groundOffset(model,false);
    const base=bake(model,cut,''),proxy=bake(model,cut,'',true);
    const full=check(base,map,true,offset),low=check(proxy,null,true,offset);
    for(const batches of [base,proxy]){
      const stripped=checkSwap(batches,[drive,'power',special]);
      assert.ok(stripped.has(drive),map+' stock drive');
      if(cut)assert.ok(stripped.has('power'),map+' stock engine');
      if(model==='crane')assert.ok(stripped.has('canopy'),map+' stock boom');
    }
    const wheels=check(bake(model,cut,drive),null,true,offset);
    const simple=check(bake(model,cut,drive,true),null,true,offset);
    assert.ok(simple>0&&simple<wheels*.5,map+' drive detail ratio');
    if(cut)assert.ok(check(bake(model,cut,'power',true))>0);
    assert.ok(low<full*.5,map+' detail ratio');
    for(const k of Object.values(fitted)){
      const tris=check(bake(model,cut,k));
      if(!cut||!(k==='rack'||k===special||model==='mt07'&&k==='supplies'))assert.ok(tris>0,map+' '+k);
    }
    // Shape changes may subdivide a painted panel in a batch that also
    // contains removable parts. Their ranges must still restore exactly.
    const marks=['flatL','flatR','dentL','dentR'];
    for(const [key,batches] of [['',base],['low',proxy]]){
      const backup=batches.map(b=>b.p.slice());
      PPKRunning.damage(model,key,batches,marks);
      assert.ok(batches.some((b,i)=>b.p.some((f,j)=>f!==backup[i][j])),map+' deformation');
      PPKDents.damage(model,key,batches,marks,cut);
      check(batches,null,true,offset);
      assert.ok(checkSwap(batches,[drive,'power',special]).has(drive));
    }
    for(const part of ['panels',drive,'chains']){
      const batches=bake(model,cut,part);
      PPKRunning.damage(model,part,batches,marks);
      PPKDents.damage(model,part,batches,marks,cut);
      check(batches,null,false,part==='chains'?0:offset);
    }
    console.log(map,full,low);
  }
}
for(const key of Object.keys(F.kits)){
  require('../hangar/models/'+key+'.ao.js');
  check(bake('mt07',false,key),key);
}
assert.ok(!F.fits('custom','engine','power'));
assert.ok(!F.fits('custom','roof','rack'));
assert.ok(!F.fits('crane','cabin','rack'));
assert.ok(!F.fits('mt07','roof','__proto__'));
assert.ok(!F.fits('rally','paint','constructor'));
console.log('PASS — location, approval, preview, buffers, all parts and camera detail levels');

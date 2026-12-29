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
const {bake,maps}=globalThis.PPKGeometry;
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
const fitted={roof:'rack',cabin:'lamps',drive:'chains',hull:'guard',extra:'supplies'};
for(const model of ['crane','scout','apc','rally','mt07']){
  const vehicle={...v,model};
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
  for(const cut of ['rally','mt07'].includes(model)?[false]:[false,true]){
    const map=model+(cut?'Cut':'');
    require('../hangar/models/'+map+'.ao.js');
    const offset=PPKGeometry.groundOffset(model,false);
    const full=check(bake(model,cut,''),map,true,offset),low=check(bake(model,cut,'',true),null,true,offset);
    assert.ok(low<full*.5,map+' detail ratio');
    for(const k of Object.values(fitted)){
      const tris=check(bake(model,cut,k));
      if(k!=='rack'||!cut)assert.ok(tris>0,model+' '+k);
    }
    console.log(map,full,low);
  }
}
for(const key of Object.keys(F.kits)){
  require('../hangar/models/'+key+'.ao.js');
  check(bake('mt07',false,key),key);
}
assert.ok(!F.fits('custom','roof','rack'));
assert.ok(!F.fits('crane','cabin','rack'));
assert.ok(!F.fits('mt07','roof','__proto__'));
assert.ok(!F.fits('rally','paint','constructor'));
console.log('PASS — location, approval, preview, buffers, all parts and camera detail levels');

// Run with node tests/evo-transport.cjs. Synthetic garage, no account or API.
'use strict';
const assert=require('node:assert/strict');
globalThis.window=globalThis;
require('../room/evo/transport.js');
require('../hangar/vehicle-model.js');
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
const meshes=globalThis.PPKVehicleMesh();
assert.deepEqual(new Set(meshes.map(m=>m.group)),new Set(['body','cab','tracks',...Object.keys(F.kits)]));
for(const {p,n,color,i} of meshes){
  assert.ok(p.length>0&&p.length===n.length&&p.length===color.length);
  assert.ok(p.every(Number.isFinite)&&n.every(Number.isFinite));
  assert.ok(color.every(x=>x>=75));
  assert.ok(i.length%3===0&&i.every(k=>Number.isInteger(k)&&k>=0&&3*k<p.length));
}
console.log('PASS — EVO-5 garage locality, slots, visual state, mesh buffers');
require('../hangar/fleet.js');
require('../hangar/visibility.js');
for(const model of ['scout','apc','crane','rally']){
  assert.ok(F.models[model]);
  assert.match(F.reason(garage,{...v,model},p),/МТ-07/);
  assert.equal(F.reason(garage,{...v,model},{...p,slot:'paint',visual:'blue'}),'');
  let full=0;
  for(const [low,cut] of [[false,false],[true,false],...(model==='rally'?[]:[[false,true]])]){
    const batches=PPKFloormodel(model,low,cut);
    let vertexCount=0,minZ=99;
    for(const {p,n,color,i} of batches){
      assert.ok(p.length&&p.length===n.length&&p.length===color.length);
      assert.ok(p.every(Number.isFinite)&&n.every(Number.isFinite));
      assert.ok(i.length%3===0&&i.every(k=>Number.isInteger(k)&&k>=0&&3*k<p.length));
      for(let j=2;j<p.length;j+=3)minZ=Math.min(minZ,p[j]);
      vertexCount+=p.length/3;
    }
    assert.ok(Math.abs(minZ)<.02,model+' vertical position '+minZ);
    if(!low)assert.equal(atob(PPKVisibility[model+(cut?'Cut':'')]).length,Math.ceil(vertexCount/2));
    if(low)assert.ok(vertexCount<full*.6);
    if(!low&&!cut)full=vertexCount;
  }
}
console.log('PASS — 4 catalog models, distance meshes, cutaways and baked shading');

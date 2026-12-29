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
      if(cut)assert.ok(checkSwap(batches,['cargo']).has('cargo'),map+' replace display stock');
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
// A physical space is measured independently of mass. Keep exact sub-gram
// quantities and carry a kit's contents once, in the same footprint.
require('../hangar/parcels.js');
function lot(name,ml=200,grams=100,qty=1,w=1,h=1){
  return {item:{name,ml,grams,qty,w,h},inside:[]};
}
const med=lot('Аптечка',2400,600,1,3,2);
med.inside.push(lot('Бинт',50,100,4).item);
const load={model:'rally',cargo:[med],condition:{load:3,capacity:4}};
assert.equal(F.cargoStats(load).grams,1000);
assert.equal(F.cargoStats(load).total,4000);
assert.equal(F.cargoStats(load).error,'');
assert.equal(F.cargoStats(load).boxes.length,1);
assert.equal(F.cargoStats({...load,cargo:[med,lot('Гайки',.1,.01,3)]}).excess,.03);
assert.equal(F.cargoStats({...load,condition:{capacity:0}}).excess,1000);
assert.equal(F.cargoStats({...load,condition:{}}).capacity,null);
assert.ok(F.cargoStats({...load,model:'custom'}).error);
assert.ok(F.cargoStats({model:'rally',cargo:[lot('Станок',250000,5,4)]}).error);
assert.ok(!F.canLoad({slot:'main',id:'evo5-issued'}));
assert.ok(!F.canLoad({slot:'in-kit'}));
assert.ok(F.canLoad({slot:'handL'}));
const names=['Ящик','Сумка','Бочка','Аптечка','Фляга','Канистра','Паёк','Инструменты','Скатка','Запчасти','Кейс'];
assert.equal(new Set(names.map(name=>F.wrapping({name}))).size,names.length);
for(const model of Object.keys(F.bays)){
  const cargo=Array.from({length:100},(_,j)=>lot(names[j%names.length],250+(j%8)*711,25,1,1+j%2,1+j%4));
  const stats=F.cargoStats({model,cargo});
  assert.ok(stats.boxes.length>0&&stats.occupied<=stats.volume&&stats.used<=stats.floor);
  assert.deepEqual(F.cargoStats({model,cargo}),stats);
  for(const [j,a] of stats.boxes.entries()){
    const zone=F.bays[model].find(([x,y,z,r,b,t])=>a.x-a.w/2>=x&&a.y-a.d/2>=y&&a.z>=z&&
      a.x+a.w/2<=r&&a.y+a.d/2<=b&&a.z+a.h<=t);
    assert.ok(zone,model+' boundaries');
    let supported=a.z===zone[2];
    for(const b of stats.boxes.slice(0,j)){
      const dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
      assert.ok(dx>=(a.w+b.w)/2||dy>=(a.d+b.d)/2||a.z+a.h<=b.z||b.z+b.h<=a.z,model+' collision');
      if(Math.abs(a.z-b.z-b.h-.004)<.00001&&dx+a.w/2<=b.w/2+.00001&&dy+a.d/2<=b.d/2+.00001){
        assert.ok(!['water','barrel','bag','roll','fuel'].includes(b.kind));
        supported=true;
      }
    }
    assert.ok(supported,model+' unsupported');
    const batches=bake(model,true,'cargo',false,[a]);
    assert.ok(check(batches)>0);
    for(const {p} of batches)for(let k=0;k<p.length;k+=3)
      assert.ok(Math.abs(p[k]-a.x)<=a.w/2+1e-5&&Math.abs(p[k+1]-a.y)<=a.d/2+1e-5&&
        p[k+2]>=a.z-1e-5&&p[k+2]<=a.z+a.h+1e-5,model+' '+a.kind+' outside package');
  }
  assert.ok(bake(model,true,'cargo',false,stats.boxes).length<30,'Batched per material');
  assert.ok(F.cargoStats({model,cargo:Array(100).fill(lot('Бочка',24000))}).error);
}
console.log('PASS — location, approval, preview, buffers, parts, mass, stacking, all five cargo bays');
// Real inspection states must provide independently movable meshes on the
// stock chassis, and leave the old section/exterior lighting maps usable.
for(const model of Object.keys(F.bays)){
  for(const access of ['cab','rear','engine']){
    const b=bake(model,true,'',false,[],access);
    const moving=b.filter(o=>o.joint);
    assert.ok(moving.length>1,model+' '+access);
    assert.ok(moving.length<b.length);
    for(const {joint,p,n,i} of b){
      assert.ok(p.every(Number.isFinite)&&n.every(Number.isFinite));
      assert.ok(i.length%3===0&&i.every(j=>j*3<p.length));
      if(!joint)continue;
      assert.ok(['x','y','z'].includes(joint.axis));
      assert.ok(Math.abs(joint.angle)>.1&&Math.abs(joint.angle)<Math.PI);
      assert.ok(joint.pivot.length===3&&joint.pivot.every(Number.isFinite));
    }
  }
  const car={model,cargo:[lot('Ящик'),lot('Кейс')]};
  const moved=F.rearrange(car,0,{bay:0,x:4,y:0,turn:false});
  assert.ok(!moved.error,moved.error);
  assert.ok(!car.cargo[0].place);
  car.cargo=moved.cargo;
  const stack=F.rearrange(car,1,{bay:0,x:4,y:0,turn:true});
  assert.ok(!stack.error);
  car.cargo=stack.cargo;
  assert.ok(car.cargo[1].place.z>0);
  assert.ok(F.rearrange(car,0,{bay:0,x:0,y:2,turn:false}).error);
  assert.ok(F.rearrange(car,1,{bay:0,x:5,y:0,turn:false}).error);
  assert.ok(F.rearrange(car,1,{bay:0,x:-1,y:0,turn:false}).error);
  assert.ok(F.rearrange(car,1,{bay:0,x:.3,y:0,turn:false}).error);
  const reopened=F.cargoStats(JSON.parse(JSON.stringify(car)));
  assert.equal(reopened.boxes[1].z,stack.box.z);
  assert.equal(reopened.boxes[1].turn,true);
  assert.equal(reopened.grams,moved.stats.grams);
  assert.ok(F.rearrange(car,null).cargo.every(l=>!l.place));
}
console.log('PASS — 15 movable assemblies, saved grid coordinates, support and reset');

// Live mode carries every moving panel on a single rigid shell. A hinge
// belongs to a control regardless of trim material or installable part.
for(const model of ['crane','rally','mt07','scout','apc']){
  require('../hangar/models/'+model+'Live.ao.js');
  const body=bake(model,true,'',false,[],'all');
  const keys=['cab','rear','engine'];
  if(['rally','crane','mt07'].includes(model))keys.push('passenger');
  assert.deepEqual(new Set(body.filter(o=>o.joint).map(o=>o.joint.leaf)),new Set(keys));
  for(const key of ['',...Object.keys(F.visuals.drive),'panels','power','supplies','rack']){
    const batches=key?bake(model,true,key,false,[],'all'):body;
    for(const {p,n,color,i,joint} of batches){
      assert.ok(p.length===n.length&&p.length===color.length&&p.every(Number.isFinite));
      assert.ok(i.length%3===0&&i.every(j=>j*3<p.length));
      for(let j=joint;j;j=j.parent){
        assert.ok(keys.includes(j.leaf),model+' '+key+' '+j.leaf);
        assert.ok(j.pivot.every(Number.isFinite)&&Math.abs(j.angle)<Math.PI);
      }
      if(model==='crane'&&['cab','passenger'].includes(joint?.leaf)){
        assert.equal(joint.parent?.leaf,'engine');
      }
    }
  }
}
console.log('PASS — live hinges, attached equipment and baked lighting for five vehicles');

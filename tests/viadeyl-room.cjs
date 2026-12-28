// Run from the repository root with node tests/viadeyl-room.cjs, no network or credentials.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

let glass,now=0;
const noop=()=>{};
const room=vm.createContext({
  window:{addEventListener:noop},Blob,performance:{now:()=>now},
  document:{
    body:{append:node=>{glass=node;}},
    createElement:()=>({
      style:{removeProperty(key){delete this[key];}},dataset:{},
      classList:{toggle:noop,add:noop},setAttribute:noop,append:noop,addEventListener:noop
    })
  }
});
function load(file){
  const filename=path.join(__dirname,'..','room',file);
  const source=fs.readFileSync(filename,'utf8');
  vm.runInContext(source,room,{filename});
  return source;
}
load('viadeyl-records.js');
load('viadeyl-bridge.js');
const {PPKViadeylBridge:bridge,PPKRecords:codec}=room.window;
const frame=bridge.connect(new URL('https://example.invalid/terminal/'),true);
for(const [w,h] of [[1200,740],[390,844],[1880,672]]){
  room.innerWidth=w;room.innerHeight=h;
  const screen=[0,0,w,0,w,h,0,h], desk=[310,240,462,252,455,349,312,331];
  for(const enter of [true,false]){
    bridge.travel(enter,1000);
    for(let i=0;i<=40;i++){
      const progress=enter?i/40:1-i/40;
      const corners=desk.map((n,j)=>n+(screen[j]-n)*progress);
      bridge.project(corners,now);
      const m=glass.style.transform.slice(9,-1).split(',').map(Number);
      assert.equal(m.length,16);
      for(let j=0;j<8;j+=2){
        const x=screen[j],y=screen[j+1],q=m[3]*x+m[7]*y+m[15];
        const left=(m[0]*x+m[4]*y+m[12])/q,top=(m[1]*x+m[5]*y+m[13])/q;
        assert.ok(Math.hypot(left-corners[j],top-corners[j+1])<.1,'Raster leaves CRT at step '+i);
      }
      now+=25;
    }
    bridge.settle(enter);
    assert.equal(bridge.frame,frame,'The reader must keep the same document');
  }
}
for(const file of ['disk.js','disk-model.js','disk-canvas.js']){
  const src=fs.readFileSync(path.join(__dirname,'..','room',file),'utf8');
  assert.doesNotMatch(src,/в дисководе|к столу|rack-caption|drive-shortcut/iu,'An in-world drawer must not duplicate its physical state');
}
const article={id:'map',command:'карта',title:'Карта',blocks:[],meta:{disks:['atlas']}};
const extra={...codec.volumes[0],id:'disk-11111111-1234-4905-9999-000000000001',title:'Маршруты',name:'ПУТЬ',note:'',icon:'signal'};
const payload=codec.catalogChange(extra,[article],new Set(['map']));
assert.equal(payload.version,0);
const rows=codec.prepare([article,{...payload,version:1}],true);
assert.equal(rows.length,1);
assert.equal(codec.volumes[3].serial,'04');
assert.equal(codec.decode(rows[0]).meta.disks.includes(extra.id),true);
assert.equal(codec.decode(codec.encode(article)).meta.disks.includes(extra.id),false);
assert.throws(()=>codec.catalogChange(codec.volumes[0],[article],new Set()));
console.log('PASS — CRT projection, rack and archive');

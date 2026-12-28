// Standalone regression test. Run with node tests/viadeyl-drive.cjs.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const listeners={}, sounds=[], jobs=[], storage=new Map(), mail=[];
let time=0, effects=true, receive;
const noop=()=>{};
const room=vm.createContext({
  window:{
    addEventListener(type,fn){(listeners[type]??=[]).push(fn);},
    dispatchEvent(e){for(const fn of listeners[e.type]||[])fn(e);},
    roomGame:{blocked:()=>false,effectsEnabled:()=>effects},
    roomSound:{play:id=>sounds.push(id)},
    roomScene:{setShot(){assert.fail('A disk exchange must not move the camera');}},
    PPKArchiveFeed:{connect(fn){receive=fn;}}
  },
  document:{
    body:{append:noop,classList:{contains:()=>false,add:noop,remove:noop}},
    createElement:()=>({
      style:{removeProperty:noop},dataset:{},contentWindow:{postMessage:m=>mail.push(m)},
      classList:{toggle:noop,add:noop},setAttribute:noop,append:noop,addEventListener:noop
    })
  },
  localStorage:{getItem:key=>storage.get(key),setItem:(k,v)=>storage.set(k,v)},
  performance:{now:()=>time},requestAnimationFrame:fn=>jobs.push(fn),
  innerHeight:720,setTimeout:noop,clearTimeout:noop,URL,Blob,location:new URL('https://example.invalid/room/'),
  CustomEvent:class{constructor(type,init){this.type=type;Object.assign(this,init);}}
});
for(const f of ['viadeyl-records','archive','viadeyl-bridge','disk']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../room/'+f+'.js'),'utf8'),room);
}
function advance(ms){
  for(const end=time+ms;time<end;){
    time=Math.min(end,time+16);
    for(const frame of jobs.splice(0))frame(time);
  }
}
const {PPKDiskDrive:drive,PPKViadeylBridge:bridge,PPK_ARCHIVE:archive}=room.window;
const frame=bridge.connect(new URL('https://example.invalid/room/terminal/'),true);
frame.dataset.ready='1';
const record=archive.find(r=>r.command==='чайнотаун').id;
receive(archive,[record]);
drive.choose('0');
assert.equal(drive.active,false,'Empty slot must stay empty');
drive.choose('1');
drive.choose('2');
assert.equal(mail[0].type,'ppk:viadeyl:reading');
assert.equal(drive.state().next,'industry');
advance(1400);
assert.equal(bridge.disk,'atlas','Disk committed before the latch');
advance(1400);
assert.equal(bridge.disk,'industry');
assert.equal(mail.at(-1).type,'ppk:viadeyl:disk');
assert.deepEqual(sounds,['diskEject','diskSlide','diskSeat','diskLift','diskSlide','diskLock']);
assert.equal(drive.follow(record),false,'A docked frame cannot operate the changer');
bridge.settle(true);
assert.equal(drive.follow(record),false,'Withdrawn article triggered the drive');
receive(archive);
assert.equal(drive.follow('missing'),false);
assert.equal(drive.follow(record),true);
assert.equal(drive.follow(record),false);
advance(1900);
assert.equal(bridge.disk,'atlas');
assert.equal(mail.at(-1).target,record);
assert.equal(drive.follow(record),false,'Already reading this disk');
bridge.settle(false);
effects=false;
drive.choose('2');
assert.equal(bridge.disk,'bestiary');
assert.equal(storage.get('ppk.viadeyl.disk.v1'),'bestiary');
assert.equal(sounds.at(-1),'diskLock');
assert.equal(drive.active,false);
assert.equal(jobs.length,0);
assert.equal(bridge.frame,frame);
const terminal=fs.readFileSync(path.join(__dirname,'../room/terminal/terminal.js'),'utf8');
assert.doesNotMatch(terminal,/Другие дискеты лежат|Для перехода к месту введите/iu);
console.log('PASS — drawer, guided reference, drive timing, sound, persistence, no camera motion');

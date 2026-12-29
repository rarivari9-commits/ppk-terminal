'use strict';
// Run with --write after changing the interactive body or the source AO maps.
// Match the old reference lighting once, quantized to the original 4 bits.
const fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../hangar/models');
require('../hangar/geometry.js');
const {bake}=globalThis.PPKGeometry;
for(const name of ['armor','rally','crane','mt07'])require(path.join(dir,name+'.js'));
const list=process.argv.slice(2).filter(s=>!s.startsWith('-'));
for(const id of list.length?list:['rally','crane','mt07','apc','scout']){
  if(!['rally','crane','mt07','apc','scout'].includes(id))throw Error(id);
  for(const key of [id,id+'Cut'])require(path.join(dir,key+'.ao.js'));
  const all=bake(id,true,'',false,[],'all');
  const bytes=Buffer.alloc(Math.ceil(all.reduce((n,b)=>n+b.color.length,0)/6));
  let i=0;
  for(const b of all)for(let k=0;k<b.color.length;k+=3,i++){
    const v=Math.max(0,Math.min(15,Math.round((b.color[k]-75)/12)));
    bytes[i>>1]|=v<<(4*(i&1));
  }
  const file=path.join(dir,id+'Live.ao.js');
  const data='globalThis.PPKGeometry.maps.'+id+'Live=[\n'+bytes.toString('base64').match(/.{1,190}/g).map(s=>"  '"+s+"'").join(',\n')+"\n].join('');\n";
  if(process.argv.includes('--write'))fs.writeFileSync(file,data);
  else if(fs.readFileSync(file,'utf8')!==data)throw Error('Stale light map for '+id);
  console.log(id,i,data.length,[...new Set(all.filter(b=>b.joint).map(b=>b.joint.leaf))]);
}

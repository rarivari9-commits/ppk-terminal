// The archive API already versions, validates and publishes ordered text and
// image blocks. Keep uploaded portraits as normal image blocks so that all
// existing storage checks, backups and draft/restore operations still apply.
(() => {
  'use strict';
  const catalogId='47d4d299-b573-4c57-86bf-c4dd9df4240e';
  const base=[
    {id:'atlas',title:'Атлас острова',name:'АТЛАС',note:'ОСТРОВА',foil:'#8dcfba',plastic:'#203e43',icon:'atlas',tone:'default'},
    {id:'industry',title:'Торговля',name:'ТОРГОВЛЯ',note:'РАСЧЁТЫ',foil:'#ffd15f',plastic:'#bd8725',icon:'industry',tone:'gold'},
    {id:'bestiary',title:'Бестиарий',name:'БЕСТИАРИЙ',note:'ФЛОРА И ФАУНА',foil:'#80d8ff',plastic:'#347fa6',icon:'bestiary',tone:'ice'}
  ];
  const disks=Object.create(null), icons=['atlas','industry','bestiary','star','archive','signal'];
  let volumes, version=0, bindings=new Map();
  const themes=Object.freeze({default:'Цвет дискеты',gold:'Золотой',ice:'Светло-голубой',blue:'Голубой',green:'Изумрудный',grey:'Серый',red:'Красный'});
  const sections=Object.freeze(['Общее','Аванпосты','Перевалочные пункты','Организации','Исследования','Торговля','Бестиарий','Остров','Конвоирование','Связь','Население','Племена','Искусственные','Сети ББМ','Медицина','Хроники','Животные','Растения']);
  const reserved=Object.freeze(['картотека','справка','помощь','команды','help','очистить','clear','выход','выйти','выйти из терминала','выход из терминала','exit','конвоиры','фракции','локации']);
  const magic='@viadeyl/1 ';
  const clean=s=>typeof s==='string'?s.trim():'';
  const norm=s=>clean(s).normalize('NFC').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[\s‑–—-]+/g,' ');
  const list=a=>Array.isArray(a)?a:[];
  // One versioned archive row, protected by the same admin endpoint as articles.
  // Never publish article bodies or draft metadata when changing the rack.
  const key='ppk.viadeyl.rack.v1';
  function volume(v,i){
    if(!v || !(i<base.length?v.id===base[i].id:/^disk-[a-f0-9-]{36}$/.test(v.id)) ||
       !clean(v.title)||!clean(v.name)||!icons.includes(v.icon)||
       ![v.foil,v.plastic].every(c=>/^#[\da-f]{6}$/i.test(c)))throw Error('Проверьте оформление дискеты.');
    return {id:v.id,title:clean(v.title).slice(0,40),name:clean(v.name).slice(0,16),note:clean(v.note).slice(0,16),
      serial:String(i+1).padStart(2,'0'),foil:v.foil,plastic:v.plastic,icon:v.icon,
      tone:Object.hasOwn(themes,v.tone)?v.tone:base[i]?.tone||'default'};
  }
  function install(items,revision,changes){
    if(!Array.isArray(items)||items.length<3||items.length>99||!Number.isSafeInteger(revision)||revision<0)throw Error('Повреждён каталог дискет.');
    const next=items.map(volume);
    if(new Set(next.map(v=>v.id)).size!==next.length)throw Error('Повторяется номер дискеты.');
    const table=new Map();
    for(const [id,disk,since,yes] of changes){
      if(typeof id!=='string'||!Number.isSafeInteger(since)||since>revision||typeof yes!=='boolean'||!next.some(v=>v.id===disk))
        throw Error('Некорректная привязка записи.');
      if(!table.has(id))table.set(id,new Map());
      table.get(id).set(disk,{since,yes});
    }
    version=revision;bindings=table;
    if(JSON.stringify(next)===JSON.stringify(volumes))return;
    volumes=next;
    for(const id of Object.keys(disks))delete disks[id];
    for(const v of volumes)disks[v.id]=v.title;
  }
  install(base,0,[]);
  function restore(){
    try{
      const data=JSON.parse(localStorage.getItem(key));
      if(data && data.version>version)install(data.items,data.version,[]);
    }catch{}
  }
  function prepare(records,admin=false){
    const row=records.find(r=>r.id===catalogId);
    if(!row){
      if(admin||version)install(base,0,[]);
    }else{
      const raw=row.blocks.map(b=>JSON.parse(b.text));
      const [header,...parts]=raw, chunks=parts.filter(Array.isArray);
      header.volumes=parts.filter(x=>x.volumes).flatMap(x=>x.volumes);
      if(header.format!=='viadeyl-disks/1')throw Error('Версия каталога дискет не поддерживается.');
      install(header.volumes,row.version,chunks.flat());
    }
    if(!admin)try{
      if(row)localStorage.setItem(key,JSON.stringify({version,items:volumes}));
      else localStorage.removeItem(key);
    }catch{}
    return records.filter(r=>r.id!==catalogId);
  }
  function catalogChange(item,records,chosen){
    const items=volumes.slice(), pos=items.findIndex(v=>v.id===item.id);
    if(pos<0&&items.length>=99)throw Error('В картотеке помещается 99 дискет.');
    if(items.some(v=>v.id!==item.id&&norm(v.title)===norm(item.title)))throw Error('Такое название уже есть в картотеке.');
    const index=pos<0?items.length:pos;
    items[index]=volume(item,index);
    // Deltas apply independently per disk. A later article edit supersedes
    // the deltas it has seen, without touching unpublished versions.
    const delta=new Map();
    for(const [id,changes] of bindings)delta.set(id,new Map(changes));
    for(const r of records){
      const on=chosen.has(r.id);
      if(r.meta.disks.includes(item.id)===on)continue;
      if(!on&&r.meta.disks.length===1)throw Error('Сначала перенесите «'+r.title+'» на другую дискету.');
      if(!delta.has(r.id))delta.set(r.id,new Map());
      delta.get(r.id).set(item.id,{since:version+1,yes:on});
    }
    const rows=[];
    for(const [id,changes] of delta)for(const [disk,{since,yes}] of changes)rows.push([id,disk,since,yes]);
    const chunks=[{format:'viadeyl-disks/1'}];
    for(let i=0;i<items.length;i+=24)chunks.push({volumes:items.slice(i,i+24)});
    for(let i=0;i<rows.length;i+=72)chunks.push(rows.slice(i,i+72));
    const blocks=chunks.map(value=>({type:'text',text:JSON.stringify(value)}));
    if(blocks.some(b=>b.text.length>12000)||blocks.length>128||new Blob([JSON.stringify(blocks)]).size>375000)
      throw Error('Каталог превышает размер одной записи архива.');
    return {id:catalogId,version,action:'publish',command:'картотека',title:'Дискеты Виадеила',description:'',blocks};
  }
  function toneFor(id,theme){
    if(theme!=='default'&&Object.hasOwn(themes,theme))return theme;
    return volumes.find(v=>v.id===id)?.tone||'default';
  }
  function metadata(data={},command=''){
    const common={талоны:['industry'],монстры:['bestiary']};
    const ids=list(data.disks).filter(d=>Object.hasOwn(disks,d));
    return {
      disks:[...new Set(ids.length?ids:Object.hasOwn(common,command)?common[command]:['atlas'])],
      revision:Number.isSafeInteger(data.revision)?data.revision:0,
      aliases:[...new Set(list(data.aliases).map(clean).filter(Boolean))],
      theme:Object.hasOwn(themes,data.theme)?data.theme:'default',
      section:clean(data.section)||(command==='монстры'||command==='айсум'?'Исследования':'Общее')
    };
  }
  const bundledPhotos=new Set(['frau-dert.webp','semuel.webp','tauleria.webp','vaina.webp']);
  function encode(record){
    const special=obj=>({type:'text',text:magic+JSON.stringify(obj)});
    const blocks=[special({type:'meta',...metadata(record.meta,record.command),revision:version})];
    const image=b=>({type:'image',src:b.src,alt:clean(b.alt),caption:clean(b.caption)});
    for(const b of record.blocks){
      if(b.type==='text'){
        const text=clean(b.text);
        blocks.push(text.startsWith(magic)?special({type:'literal',text}):{type:'text',text});
      }else if(b.type==='image')blocks.push(image(b));
      else if(b.type==='heading')blocks.push(special({type:b.type,text:clean(b.text)}));
      else if(b.type==='link')blocks.push(special({type:b.type,target:clean(b.target),label:clean(b.label)}));
      else if(b.type==='person'||b.type==='file'){
        const bundled=bundledPhotos.has(b.src);
        blocks.push(special({type:b.type,name:clean(b.name),role:clean(b.role),text:clean(b.text),
          lead:b.type==='person'&&b.lead===true,photo:bundled?b.src:!!b.src,
          ...(b.src==='frau-dert.webp'?{subject:b.subject==='violet'?'violet':'richard'}:{})}));
        if(b.src&&!bundled)blocks.push(image({src:b.src,alt:b.name}));
      }else throw Error('Неизвестный блок записи.');
    }
    if(blocks.length>128||blocks.some(b=>b.text?.length>12000))throw Error('Разделите большую запись на несколько блоков или связанных страниц.');
    const {meta,...raw}=record;
    return {...raw,blocks};
  }
  function decode(record){
    const source=list(record.blocks),blocks=[];
    let meta=metadata(record.meta,record.command);
    for(let i=0;i<source.length;i++){
      const b=source[i];
      if(b?.type==='image'){blocks.push({...b});continue;}
      if(b?.type!=='text'||typeof b.text!=='string')continue;
      let info;
      if(b.text.startsWith(magic)){
        try{info=JSON.parse(b.text.slice(magic.length));}catch{}
      }
      const type=info?.type;
      if(i===0&&type==='meta')meta=metadata(info,record.command);
      else if(type==='literal'||type==='heading')blocks.push({type:type==='literal'?'text':'heading',text:clean(info.text)});
      else if(type==='link')blocks.push({type,target:clean(info.target),label:clean(info.label)});
      else if(type==='file'||type==='person'){
        const portrait=info.photo===true&&source[i+1]?.type==='image'?source[++i]:null;
        const bundled=bundledPhotos.has(info.photo);
        blocks.push({type,name:clean(info.name),role:clean(info.role),text:clean(info.text),lead:info.lead===true,src:bundled?info.photo:clean(portrait?.src),
          ...(info.photo==='frau-dert.webp'?{subject:info.subject}:{} )});
      }else blocks.push({...b});
    }
    const set=new Set(meta.disks);
    for(const [disk,{since,yes}] of bindings.get(record.id)||[]){
      if(since>meta.revision){if(yes)set.add(disk);else set.delete(disk);}
    }
    if(set.size)meta.disks=[...set];
    return {...record,blocks,meta};
  }
  window.PPKRecords=Object.freeze({disks,themes,sections,reserved,decode,encode,norm,
    prepare,toneFor,catalogChange,restore,catalogId,get volumes(){return volumes;},get version(){return version;}});
})();

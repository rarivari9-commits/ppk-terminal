// The archive API already versions, validates and publishes ordered text and
// image blocks. Keep uploaded portraits as normal image blocks so that all
// existing storage checks, backups and draft/restore operations still apply.
(() => {
  'use strict';
  const disks=Object.freeze({atlas:'Атлас острова',industry:'Экономика',bestiary:'Бестиарий'});
  const themes=Object.freeze({default:'Основной',blue:'Голубой',green:'Изумрудный',grey:'Серый',red:'Красный'});
  const sections=Object.freeze(['Общее','Аванпосты','Перевалочные пункты','Организации','Исследования']);
  const reserved=Object.freeze(['справка','помощь','команды','help','очистить','clear','выход','выйти','выйти из терминала','выход из терминала','exit','конвоиры','фракции','локации']);
  const magic='@viadeyl/1 ';
  const clean=s=>typeof s==='string'?s.trim():'';
  const norm=s=>clean(s).normalize('NFC').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[\s‑–—-]+/g,' ');
  const list=a=>Array.isArray(a)?a:[];
  function metadata(data={},command=''){
    const common={талоны:['industry'],монстры:['bestiary'],айсум:['bestiary'],мир:Object.keys(disks),конвои:['atlas','industry']};
    const ids=list(data.disks).filter(d=>Object.hasOwn(disks,d));
    return {
      disks:[...new Set(ids.length?ids:Object.hasOwn(common,command)?common[command]:['atlas'])],
      aliases:[...new Set(list(data.aliases).map(clean).filter(Boolean))],
      theme:Object.hasOwn(themes,data.theme)?data.theme:'default',
      section:clean(data.section)||(command==='монстры'||command==='айсум'?'Исследования':'Общее')
    };
  }
  function encode(record){
    const special=obj=>({type:'text',text:magic+JSON.stringify(obj)});
    const blocks=[special({type:'meta',...metadata(record.meta,record.command)})];
    const image=b=>({type:'image',src:b.src,alt:clean(b.alt),caption:clean(b.caption)});
    for(const b of record.blocks){
      if(b.type==='text'){
        const text=clean(b.text);
        blocks.push(text.startsWith(magic)?special({type:'literal',text}):{type:'text',text});
      }else if(b.type==='image')blocks.push(image(b));
      else if(b.type==='heading')blocks.push(special({type:b.type,text:clean(b.text)}));
      else if(b.type==='link')blocks.push(special({type:b.type,target:clean(b.target),label:clean(b.label)}));
      else if(b.type==='person'||b.type==='file'){
        blocks.push(special({type:b.type,name:clean(b.name),role:clean(b.role),text:clean(b.text),
          lead:b.type==='person'&&b.lead===true,photo:!!b.src}));
        if(b.src)blocks.push(image({src:b.src,alt:b.name}));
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
        const portrait=info.photo&&source[i+1]?.type==='image'?source[++i]:null;
        blocks.push({type,name:clean(info.name),role:clean(info.role),text:clean(info.text),lead:info.lead===true,src:clean(portrait?.src)});
      }else blocks.push({...b});
    }
    return {...record,blocks,meta};
  }
  window.PPKRecords=Object.freeze({disks,themes,sections,reserved,decode,encode,norm});
})();

// EVO-5 / inspection bench. The room already owns a WebGL context. This small
// orthographic mesh renderer shares no GPU state with it or the transition map.
(() => {
  'use strict';
  const pi=Math.PI, tau=2*pi;
  const flavors={
    'adv-chicken':['#fef7df','#d96020','КУРИЦА'],
    'adv-pizza-square':['#ffdf67','#a5291a','ПИЦЦА'],
    'adv-eggs':['#f4efe5','#cc814f','ЯЙЦА'],
    'adv-sushi':['#e19937','#fffbeb','СУШИ'],
    'adv-choco-bites':['#4f2c24','#eda348','ШОКОЛАД'],
    'adv-apple-slices':['#81932f','#f4ffc5','ЯБЛОКО'],
    'adv-protein-bars':['#34383f','#dedeca','ПРОТЕИН'],
    'adv-cereal':['#d19837','#fff0d6','ЗЛАКИ'],
    'adv-tofu':['#d2b579','#fffeef','ТОФУ'],
    'adv-gummi-bugs':['#215739','#86f383','МАРМЕЛАД'],
    'adv-ramen':['#ba753d','#fff3c9','РАМЭН'],
    'cm-snack-crackers':['#138eaf','#edfcff','КРЕКЕРЫ'],
    'cm-oat-clusters':['#896752','#fff6e2','ОВСЯНКА'],
    'cm-chocolate-labs':['#d0ada5','#472524','ШОКОЛАД'],
    'adv-miso-soup':['#9e914b','#f4e3bf','МИСО'],
    'adv-ramen-classic':['#b47a2c','#f5e1ad','ЛАПША'],
    'adv-seaweed-mini-pack':['#205243','#b3dc99','ВОДОРОСЛИ'],
    'adv-soba-sesame-oil':['#a75e3b','#f5dfb2','СОБА'],
    'bb-multi-meat':['#a15c5d','#fff0dd','АССОРТИ'],
    'bb-steak':['#af7329','#ffe4b2','СТЕЙК'],
    'bb-smoked-fillet':['#645229','#ffd5aa','ФИЛЕ'],
    'bb-ham':['#15439d','#d7ecff','ВЕТЧИНА'],
    'bf-black-fuel':['#182529','#49e6dc','ББМ'],
    'jg-no5':['#183b31','#edd8a7','ЧАЙНОТАУН'],
    'zt-zavodskie':['#c33929','#fff9da','ФАБРИКА']
  };
  const photos=new Set(Object.keys(flavors).concat('calr-s805-skoba'));
  // Vector stamps avoid relying on symbol fonts on the player's device.
  const stamps={
    'adv-chicken':'M22 78 Q9 64 28 37 Q47 7 76 31 Q107 58 79 74 L32 80 Z M52 42 Q33 38 33 51 Q36 69 67 60 L80 47 M28 56 L12 63 Q1 55 4 72 Q5 82 18 74 L31 69',
    'adv-pizza-square':'M10 10 H90 V90 H10 Z M19 19 H81 V81 H19 Z M43 32 A8 8 0 1 1 27 32 A8 8 0 1 1 43 32 M72 42 A8 8 0 1 1 56 42 A8 8 0 1 1 72 42 M53 64 A8 8 0 1 1 37 64 A8 8 0 1 1 53 64',
    'adv-eggs':'M50 6 C25 6 13 48 13 60 C13 107 87 107 87 60 C87 48 75 6 50 6 Z M42 23 Q34 29 32 40',
    'adv-sushi':'M13 38 C13 4 87 4 87 38 C87 70 13 70 13 38 Z M13 38 V64 C13 94 87 94 87 64 V38 M35 37 C35 23 67 23 67 37 C67 52 35 52 35 37 Z',
    'adv-choco-bites':'M5 61 L62 4 L95 37 L38 94 Z M24 42 L57 75 M43 23 L76 56 M22 78 L79 21',
    'adv-apple-slices':'M49 32 C12 9 2 47 21 78 Q32 96 50 86 Q68 96 79 78 C98 47 88 9 49 32 Z M49 32 Q47 16 31 10 M51 23 Q72 24 72 5 Q51 3 51 23 M26 55 Q25 44 31 41',
    'adv-protein-bars':'M12 80 L68 27 L93 43 L37 96 Z M12 80 V59 L68 6 L93 22 V43 M12 59 L37 75 V96 M37 75 L93 22',
    'adv-cereal':'M7 38 Q13 86 50 86 Q87 86 93 38 C93 16 7 16 7 38 C7 60 93 60 93 38 M25 37 H30 M44 33 H49 M55 44 H61 M69 37 H75',
    'adv-tofu':'M8 28 L50 7 L92 28 V72 L50 94 L8 72 Z M8 28 L50 50 L92 28 M50 50 V94 M28 19 L72 38 V82',
    'adv-gummi-bugs':'M53 29 C95 29 86 91 53 91 C20 91 11 29 53 29 Z M53 29 V91 M38 31 Q37 4 53 11 Q69 4 68 31 M20 15 L38 24 M84 15 L68 24 M10 54 H24 M81 54 H95 M10 79 L27 71 M94 79 L77 71',
    'adv-ramen':'M5 62 Q13 94 50 94 Q87 94 95 62 Z M29 62 Q35 50 29 38 T29 11 M46 62 Q52 50 46 38 T46 11 M63 62 Q69 50 63 38 T63 11 M12 7 L93 18 M12 18 L93 27',
    'cm-snack-crackers':'M10 10 H90 V90 H10 Z M28 28 H30 M70 28 H72 M50 50 H52 M28 72 H30 M70 72 H72',
    'cm-oat-clusters':'M50 96 V18 M50 65 Q17 61 19 39 Q46 39 50 65 M50 83 Q82 81 80 61 Q51 61 50 83 M50 44 Q82 42 80 22 Q51 22 50 44 M50 29 Q31 17 45 4 Q61 6 50 29',
    'cm-chocolate-labs':'M20 31 H80 V80 H20 Z M34 31 V12 H87 V66 H80 M20 49 H80 M20 64 H80 M40 31 V80 M60 31 V80'
  };
  let artwork;
  async function illustration(id) {
    // Read the original bundled images on demand. No remote image tracking
    // and no execution of code from the archived terminal.
    artwork??=fetch('../../nodes/trade.6c93aa56b764.js').then(async response=>{
      if(!response.ok)throw Error('archive');
      const text=await response.text();
      const {scripts}=JSON.parse(text.slice(text.indexOf('{"schema"'),text.lastIndexOf('}')+1));
      const images=JSON.parse(scripts.find(s=>s.attrs.id==='ppk-trade-assets').text);
      const goods=JSON.parse(scripts.filter(s=>'data-ppk-trade-chunk' in s.attrs).map(s=>JSON.parse(s.text)).join('')).goods;
      return new Map(goods.map(g=>[g.id,images[g.image]]));
    }).catch(e=>{artwork=null;throw e;});
    return (await artwork).get(id);
  }

  function print(g,style='field') {
    const paper=document.createElement('canvas'),s=512;
    paper.width=paper.height=s;
    const c=paper.getContext('2d');
    const [ground,ink,kind]=flavors[g.id]||['#262929','#f4dba3',g.type];
    const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const text=(value,size,x,y,width,color=ink)=>{
      c.fillStyle=color;c.font='bold '+size+'px Arial, "DejaVu Sans", sans-serif';c.fillText(value,x,y,width);
    };
    rect(ground,0,0,s,s);
    if(style==='tin'){
      const centauri=g.id.startsWith('cm-')||g.id==='adv-pizza-square';
      rect(centauri?ink:'#a7afb8',0,0,s,290);
      const title=centauri?ground:'#48545e';
      c.save();c.fillStyle=centauri?ground:'#d8e1e9';
      for(const x of [0,459])for(let y=0;y<240;y+=27){
        c.beginPath();c.moveTo(x,y);c.lineTo(x+53,y+29);c.lineTo(x+53,y+41);c.lineTo(x,y+12);c.fill();
      }
      c.restore();
      text(centauri?'CENTAURI':'ADVANCED',64,58,80,386,title);
      text(centauri?'SYNTHETIC':'NUTRITION',61,58,134,386,title);
      text('COMPACTED  FOOD  PORTION',27,58,174,397,title);
      text('50',48,58,265,90,title);text(kind,31,168,263,280,title);
      c.save();c.translate(22,345);c.scale(1.13,1.13);
      c.strokeStyle=ink;c.lineJoin=c.lineCap='round';c.lineWidth=4;
      c.stroke(new Path2D(stamps[g.id]));c.restore();
      const words=g.name.toUpperCase().split(' ');
      if(words.length===1)text(words[0],76,151,419,337);
      else {text(words[0],69,151,389,337);text(words.slice(1).join(' '),75,151,455,337);}
    }else{
      rect(ink,24,24,464,8);
      text(g.company+'   /   '+kind,44,32,93,444);
      text(g.name.toUpperCase(),73,30,240,450);
      text(g.line||g.type,34,32,320,442);
      for(let i=0;i<42;i++)rect(ink,34+i*7,370,1+(i*i%5),72);
      text(g.type,52,365,430,110);
      rect(ink,24,478,464,7);
    }
    const foil=c.createLinearGradient(0,0,430,512);
    for(const [offset,color] of [[0,'#00000022'],[.24,'#ffffff2a'],[.29,'#ffffff07'],[.66,'#070d190c'],[1,'#ffffff1d']])foil.addColorStop(offset,color);
    rect(foil,0,0,s,s);
    return c.getImageData(0,0,s,s).data;
  }

  // Local coordinates: +Y up, +Z towards the observer. Each part is a stack
  // of closed rings. Front and back, bevels and side walls are all triangles.
  function model(g) {
    const mesh=[],id=g.id,metal='#99a6aa',edge='#c7d0cf',black='#202930',rubber='#343936',
      olive='#687055',orange='#d77b32',cream='#d0c599',blue='#497a94';
    const color=flavors[id]?.[0]||olive;
    let texture;
    const circle=(r,n=24)=>Array.from({length:n},(_,i)=>[Math.cos(tau*i/n)*r,Math.sin(tau*i/n)*r]);
    const round=(w,h,r)=>{
      r=Math.min(w/2,h/2,r);
      if(r<=0)return [[w/2,h/2],[-w/2,h/2],[-w/2,-h/2],[w/2,-h/2]];
      const p=[];
      for(let j=0;j<4;j++)for(let i=0;i<=4;i++){
        const a=pi*(j+i/4)/2;
        p.push([(j===0||j===3?1:-1)*(w/2-r)+r*Math.cos(a),(j<2?1:-1)*(h/2-r)+r*Math.sin(a)]);
      }
      return p;
    };
    function part(profile,x,y,z,d,tint,axis='z',tilt=0,bevel=0){
      const point=(u,v,w)=>{
        const [a,b,c]=axis==='y'?[u,w,-v]:axis==='x'?[w,v,-u]:[u,v,w];
        return [x+a*Math.cos(tilt)-b*Math.sin(tilt),y+a*Math.sin(tilt)+b*Math.cos(tilt),z+c,u,v];
      };
      const rgb=texture&&tint===texture?null:[1,3,5].map(i=>parseInt(tint.slice(i,i+2),16));
      const tri=(a,b,c)=>mesh.push({a,b,c,rgb});
      const ring=(w,k=1)=>profile.map(([u,v])=>point(u*k,v*k,w));
      const rings=bevel?[ring(-d/2,.95),ring(-d/2+bevel),ring(d/2-bevel),ring(d/2,.95)]:[ring(-d/2),ring(d/2)];
      const front=point(0,0,d/2),back=point(0,0,-d/2);
      for(let i=0;i<profile.length;i++){
        const j=(i+1)%profile.length;
        tri(front,rings.at(-1)[i],rings.at(-1)[j]);tri(back,rings[0][j],rings[0][i]);
        for(let l=1;l<rings.length;l++){
          const a=rings[l-1],b=rings[l];tri(a[i],a[j],b[i]);tri(b[i],a[j],b[j]);
        }
      }
    }
    const box=(x,y,z,w,h,d,c,r=0,a=0)=>part(round(w,h,r),x,y,z,d,c,'z',a,Math.min(r*.32,d*.22));
    const tube=(x,y,z,r,d,c,axis='z',a=0)=>part(circle(r),x,y,z,d,c,axis,a,Math.min(.022,d*.18));
    function tag(x,y,z,w,h,r=0) {
      texture??=print(g,id in stamps?'tin':'field');
      const start=mesh.length;
      part(round(w,h,r),x,y,z,.004,texture);
      for(const tri of mesh.slice(start))for(const p of [tri.a,tri.b,tri.c])if(!p.uv){
        p[3]=(p[3]/w+.5)*511;p[4]=(.5-p[4]/h)*511;p.uv=true;
      }
    }
    const sides=[-1,1];
    if(id in stamps){
      box(0,0,0,2.38,2.64,.78,metal,.29);
      box(0,0,.26,2.42,2.68,.17,black,.30);
      box(0,0,.389,2.51,2.77,.16,edge,.32);
      box(0,0,.473,2.34,2.59,.04,rubber,.28);
      tag(0,0,.501,2.24,2.49,.24);
      box(0,0,-.397,2.1,2.35,.03,edge,.19);
      for(let i=-2;i<=2;i++)box(0,i*.34,-.42,1.8,.11,.025,metal,.04);
    }else if(id.startsWith('adv-')){
      const triangle=[[0,1.78],[-1.62,-1.05],[1.62,-1.05]];
      part(triangle,0,0,0,.54,metal,'z',0,.05);
      part(triangle,0,0,.29,.12,color,'z',0,.035);
      for(let i=0;i<110;i++){
        const y=(i*79%97)/41-.92;
        box((1.55-y)*.535*Math.sin(8*i),y,.351,.073,.102,.016,i%3?color:i%2?olive:cream,0,i);
      }
      part([[0,.94],[-.83,-.5],[.83,-.5]],0,0,.37,.025,black);
      tag(0,-.18,.39,.87,.49);
    }else if(id.startsWith('bb-')||id==='pr-dry-vegetables'){
      const w=id==='bb-smoked-fillet'?2.86:1.88,h=w===2.86?1.95:2.86;
      box(0,0,0,w,h,.08,color,.07);
      for(let i=0;i<5;i++)for(const s of sides)box(0,s*(h/2-.055-i*.04),0,w,.022,.1,i%2?color:metal);
      box(0,0,0,w-.12,h-.41,.42,color,.27);
      box(0,0,.2,w-.31,h-.63,.19,id==='pr-dry-vegetables'?orange:'#8d4840',.29);
      for(let i=-2;i<=2;i++)box(i*.24,0,.3,.04,h-.9,.015,'#c5906b',.02,-.17);
      tag(0,.18,.32,w-.46,.80);
      tube(0,h/2-.115,.056,.046,.006,black);
    }else if(flavors[id]){
      box(0,0,0,1.6,2.26,.68,color,.04);
      box(0,1.12,0,1.63,.18,.71,cream);
      for(let i=-2;i<=2;i++){
        const y=1.27+.11*(i%3);
        tube(i*.29,y,0,.13,.69,id==='bf-black-fuel'?black:cream,'y');
        tube(i*.29,y+.1,0,.134,.05,orange,'y');
      }
      tag(0,0,.35,1.49,2.1);
    }else if(id==='calr-s805-skoba'||id==='vo-short-carbine'){
      const short=id.startsWith('calr');
      box(-.43,-.41,0,.45,1.13,.37,black,.08,-.28);
      for(let i=0;i<4;i++)box(-.48-i*.046,-.42-i*.16,0,.48,.054,.4,rubber,0,-.28);
      box(-.04,-.31,0,.81,.065,.09,metal);box(.33,-.1,0,.06,.47,.09,metal);
      box(-.04,-.06,0,.08,.28,.12,black,0,.2);
      box(0,.38,0,1.96,.79,.69,short?blue:olive,.1);
      box(.03,.85,0,1.74,.17,.48,black,.025);
      for(let i=-4;i<=4;i++)box(i*.19,.96,0,.12,.07,.43,metal);
      if(short){
        box(.93,.39,0,.29,.89,.79,rubber,.07);
        for(let i=-1;i<=1;i++)tube(1.13,.4+i*.26,0,.116,.3,orange,'x');
        box(-.54,.38,0,.14,.8,.71,orange);
        box(.13,-.98,0,1.64,.15,.4,metal);
      }else{
        box(-1.41,.2,0,1,.62,.34,rubber,.08,.24);
        tube(1.54,.41,0,.108,1.51,black,'x');
        box(.61,-.35,0,.4,.96,.35,black,.07,.23);
        box(1.26,.38,0,.72,.44,.49,olive);
      }
      tag(.03,.37,.35,.72,.47);
    }else if(id.startsWith('calr-')){
      const tint=['#dfa545','#c95740','#8bb7c8','#5eb58c','#e95544','#8577c6'][['poliklet','f','sh','z','r','u'].indexOf(id.split('-').at(-1))];
      for(let i=-1;i<=1;i++){
        tube(i*.54,0,0,.262,2.03,metal,'y');
        tube(i*.54,.64,0,.27,.39,tint,'y');tube(i*.54,1.11,0,.14,.24,rubber,'y');
      }
      box(0,-1,0,1.75,.28,.65,black,.05);box(0,-.12,0,1.74,.88,.61,tint,.04);
      tag(0,-.12,.315,1.56,.74);
    }else fieldGoods(g,{box,tube,tag,metal,edge,black,rubber,olive,orange,cream,blue,sides});
    return {mesh,texture};
  }

  function fieldGoods(g,{box,tube,tag,metal,edge,black,rubber,olive,orange,cream,blue,sides}){
    const id=g.id;
    function bail(y,w,z=0,c=black){
      box(0,y+.34,z,w,.16,.22,c,.06);
      for(const s of sides)box(s*(w/2-.08),y+.14,z,.16,.42,.22,c,.05);
    }
    function wheel(x,y,z){
      const s=Math.sign(z);
      tube(x,y,z,.47,.35,rubber);
      for(let i=0;i<16;i++){
        const a=i*pi/8;
        box(x-.443*Math.sin(a),y+.443*Math.cos(a),z,.124,.091,.36,black,0,a);
      }
      tube(x,y,z+s*.18,.28,.05,olive);
      tube(x,y,z+s*.23,.16,.10,metal);
      tube(x,y,z+s*.29,.08,.04,rubber);
    }
    switch(id){
      case 'pr-tushonka-crate':
      case 'bp-762-box': {
        const wood=id.startsWith('pr'),tint=wood?'#966b49':olive;
        box(0,0,0,3,1.43,1.78,tint,.08);
        if(wood)for(let i=-1;i<=1;i++)box(0,i*.443,0,3.04,.41,1.84,'#bd8c57');
        box(0,.72,0,3.13,.19,1.97,tint,.05);
        for(const s of sides){
          box(s*1.16,.03,0,.2,1.65,2.01,wood?'#684935':black,.02);
          box(s*1.16,.48,1.02,.29,.45,.12,metal,.02);
          box(s*1.54,0,0,.14,.26,.7,rubber,.05);
          for(let i=-1;i<=1;i++)tube(s*1.16,i*.58,1.084,.038,.02,edge);
        }
        tag(0,-.03,.928,1.7,.96);
        break;
      }
      case 'nf-fuel-canister':
      case 'pr-drinking-water':
      case 'nf-heater-fuel': {
        const water=id.startsWith('pr'),small=id.endsWith('heater-fuel'),tint=water?blue:small?orange:'#a8462a';
        if(small){
          tube(0,0,0,.9,1.95,tint,'y');
          for(const s of sides)tube(0,s*.97,0,.94,.13,edge,'y');
          tube(0,1.12,0,.29,.24,black,'y');
          box(0,0,.87,.94,1.29,.14,tint,.04);tag(0,0,.95,.89,1.2);
        }else{
          box(0,0,0,2.2,2.38,1.23,tint,.21);
          for(const s of sides){
            bail(1.09,1.05,s*.27,tint);
            box(0,0,-.62,.14,2.49,.12,tint,.06,s*.74);
            box(s*.81,0,.64,.12,1.86,.11,tint,.05);
          }
          tube(-.8,1.22,0,.25,.19,black,'y');
          tube(-.8,1.38,0,.27,.15,water?cream:metal,'y');
          tube(-.8,1.29,0,.27,.059,orange,'y');
          tag(0,0,.62,1.28,1.48);
        }
        break;
      }
      case 'tr-civil-trailer':
      case 'tr-apc-convoy-kit': {
        const apc=id.startsWith('tr-apc');
        box(0,-.23,0,4,.36,1.89,black,.07);
        if(apc){
          box(0,.20,0,4.35,.90,2.04,olive,.3);
          box(-.23,.77,0,3.16,.55,1.81,olive,.24);
          for(const s of sides){
            for(let i=0;i<4;i++)wheel(i*1.02-1.53,-.42,1.02*s);
            for(let i=0;i<4;i++)box(-1.26+i*.71,.81,.91*s,.53,.26,.065,black,.04);
            box(-1.821,.79,.43*s,.09,.26,.65,black,.03);
            tube(-2.16,.28,.69*s,.116,.12,cream,'x');
          }
          tube(.23,1.1,0,.56,.27,rubber,'y');tube(.23,1.25,0,.46,.12,olive,'y');
          tube(.71,1.39,0,.033,.88,black,'y');
        }else{
          box(0,.05,0,3.91,.24,1.96,metal,.03);
          tube(0,-.41,0,.113,2.1,metal);
          for(const s of sides){
            wheel(0,-.42,1.06*s);
            for(let i=0;i<3;i++)box(0,.31+i*.23,.92*s,3.96,.21,.10,olive);
            for(let i=-1;i<=1;i++)box(1.85*i,.43,s*.98,.09,1.22,.11,metal);
            box(s*1.96,.57,0,.09,.79,1.92,olive);
            box(1.97,.28,s*.64,.09,.15,.25,'#d54e33');
          }
          tube(-2.38,-.16,0,.13,1.21,metal,'x');
          tube(-2.99,-.16,0,.18,.23,rubber,'y');
        }
        break;
      }
      case 'tr-trailer-axle':
        tube(0,0,0,.153,4,metal,'x');tube(0,0,0,.38,.53,rubber,'x');
        for(const s of sides){
          tube(1.53*s,0,0,.51,.28,black,'x');tube(1.72*s,0,0,.39,.18,edge,'x');
          tube(s,0,0,.22,.33,olive,'x');
          box(s,.28,0,.46,.14,.95,olive,.03);box(s,.39,0,.46,.11,1.35,black);
          for(let i=0;i<6;i++)tube(1.85*s,.28*Math.sin(i*pi/3),.28*Math.cos(i*pi/3),.038,.12,rubber,'x');
        }
        break;
      case 'mt-spare-armor-plate':
      case 'ai-processed-sheet': {
        const ice=id.startsWith('ai');
        box(0,0,0,2.88,2.22,ice ? .062:.22,ice?'#4eaac4':rubber,.23);
        for(const s of sides){
          for(let i=-3;i<=3;i++)box(i*.31,0,s*(ice ? .03:.11),.09,1.78,.023,ice?'#9ee3ed':olive,.035,-.33);
          for(const t of sides)tube(s*1.2,t*.88,0,.072,.264,ice?blue:metal);
        }
        tag(-.42,-.49,ice ? .051:.129,1.11,.61);
        break;
      }
      case 'md-field-injector':
        tube(0,0,0,.34,1.92,cream,'y');
        tube(0,-1.03,0,.289,.31,orange,'y');
        tube(0,1.04,0,.35,.33,metal,'y');
        tube(0,1.21,0,.27,.22,'#cd4027','y');
        box(0,.06,.33,.31,1.26,.062,black,.02);
        box(0,-.13,.36,.19,.78,.045,'#5fe9b9');
        for(let i=0;i<9;i++)box(.1,i*.13-.46,.39,.11,.016,.02,edge);
        for(const s of sides)tube(0,s*.83,0,.38,.14,blue,'y');
        break;
      case 'md-dressing-pack':
      case 'md-sterile-set':
      case 'in-repair-kit':
      case 'ml-camp-set': {
        const med=id.startsWith('md'),repair=id.startsWith('in'),tint=med?cream:repair?orange:olive;
        const w=repair?3.29:id==='md-dressing-pack'?1.92:2.55;
        box(0,0,0,w,1.8,1.17,tint,.16);
        box(0,.49,0,w+.022,.093,1.19,black,.04);
        if(!med)bail(.88,1.27);
        for(const s of sides){
          box(w*s*.39,0,0,.14,1.83,1.2,rubber,.04);
          box(w*s*.39,.48,.62,.22,.42,.13,metal,.03);
        }
        if(med){
          box(0,0,.59,.22,.96,.04,'#b94642');box(0,0,.59,.96,.22,.04,'#b94642');
        }else tag(0,-.08,.591,1.42,.84);
        break;
      }
      case 'el-radio-pack':
      case 'el-road-repeater':
      case 'el-battery-block':
      case 'el-service-lamp': {
        const battery=id==='el-battery-block',lamp=id==='el-service-lamp',repeater=id==='el-road-repeater';
        const w=battery?2.54:repeater?2.18:1.75;
        box(0,0,0,w,2.03,1.35,battery?olive:rubber,.15);
        for(const s of sides)box(0,.93*s,0,w+.05,.21,1.41,black,.048);
        if(battery){
          for(const s of sides)tube(s*.95,1.12,0,.16,.25,s===1?orange:metal,'y');
          bail(1.04,1.38);tag(0,0,.68,1.78,1.28);
        }else if(lamp){
          bail(1,1.25);
          tube(0,.01,.77,.788,.24,metal);tube(0,.01,.91,.667,.11,'#ffecaa');
          for(let i=-2;i<=2;i++)box(i*.27,0,.99,.045,1.51,.072,black);
          box(0,0,1.02,1.53,.042,.04,black);
          for(const s of sides)box(.74*s,-1,0,.13,.21,1.76,orange,.03);
        }else{
          for(const s of sides){
            tube(.55*s,1.09,.12,.19,.29,black,'y');
            if(repeater||s===1){
              tube(.55*s,1.76,.12,.047,1.33,metal,'y');
              tube(.55*s,2.45,.12,.062,.28,black,'y');
            }
          }
          box(0,.46,.69,1.39,.58,.08,black,.03);
          box(-.22,.46,.738,.79,.39,.04,'#89d29b');
          tube(.44,.45,.813,.174,.26,metal);
          for(let i=0;i<6;i++)box(-.17,-.65+i*.12,.681,1.08,.049,.03,black);
          for(let i=0;i<3;i++)tube(.579,-.58+i*.21,.713,.067,.078,i?metal:orange);
        }
        break;
      }
      case 'pr-pressed-tea':
        box(0,0,0,2.54,1.6,.59,'#71502e',.17);
        for(let i=-2;i<=2;i++)for(const s of sides)box(i*.49,s*.38,0,.44,.69,.66,'#553c2b',.06);
        box(0,0,0,1.19,1.68,.74,cream,.08);tag(0,0,.376,1.07,1.49);
        break;
      case 'in-fuel-filter':
      case 'mt-cold-lubricant': {
        const filter=id.startsWith('in');
        tube(0,0,0,.71,2.05,filter?cream:blue,'y');
        for(const s of sides){
          tube(0,1.03*s,0,.74,.15,metal,'y');
          if(filter||s===1)tube(0,1.22*s,0,filter ? .18:.38,.32,rubber,'y');
        }
        if(filter){
          for(let i=0;i<28;i++)tube(.68*Math.cos(tau*i/28),0,.68*Math.sin(tau*i/28),.07,1.92,orange,'y');
          tube(0,0,0,.765,.19,rubber,'y');
        }else{
          box(0,0,.68,.94,1.61,.12,blue,.04);tag(0,0,.75,.91,1.59);
        }
        break;
      }
      case 'ml-work-gloves':
        for(const s of sides){
          box(.67*s,.25,0,1,1.86,.56,'#ac793e',.45,-s*.13);
          box(.25*s,.07,0,.39,1,.46,cream,.19,s*.56);
          box(.71*s,-.83,0,1,.56,.67,black,.09);
          box(.71*s,-.83,0,1.04,.105,.69,orange,.04);
          for(let i=0;i<3;i++)box(.68*s,.25+i*.23,.285,.72,.066,.049,cream,.021,-s*.13);
        }
        break;
      case 'ml-thermal-blanket':
      case 'ml-road-sleepbag': {
        const thermal=id.includes('thermal');
        tube(0,0,0,.802,3.1,thermal?metal:olive,'x');
        for(const s of sides){
          tube(.97*s,0,0,.852,.21,black,'x');
          box(.97*s,0,.85,.31,.39,.12,orange,.035);
          for(let i=0;i<6;i++)tube(s*(1.569+i*.012),0,0,.74-i*.12,.021,i%2?rubber:thermal?edge:olive,'x');
        }
        bail(.818,1.9);tag(0,0,.809,.97,.49);
        break;
      }
      case 'mt-seal-set':
      case 'mt-steel-cable':
      case 'el-antenna-cable':
      case 'in-tow-strap':
      case 'in-hand-winch': {
        const seals=id==='mt-seal-set',tow=id==='in-tow-strap',wire=id==='el-antenna-cable',winch=id==='in-hand-winch';
        for(let j=0;j<4;j++)for(let i=0;i<36;i++){
          const a=tau*i/36,r=seals ? .48+j*.24:.74+j*.136;
          box(r*Math.cos(a),r*Math.sin(a),0,seals ? .09:.144,r*.19,seals ? .092:tow ? .61:.4,
            seals?(j%2?black:orange):tow?orange:wire?rubber:j%2?metal:edge,0,a);
        }
        if(seals)break;
        for(const s of sides)box(.974*s,0,0,.66,.28,.65,wire?orange:black,.046);
        if(wire)for(const s of sides)tube(.42*s,1.21,0,.132,.57,metal,'x');
        if(winch){
          tube(0,0,0,.736,.86,olive);
          tube(0,0,.45,.23,.39,metal);box(.46,.46,.7,1.54,.23,.12,orange,.07,pi/4);
          tube(.91,.91,.96,.13,.74,black);box(0,-1.18,0,2.68,.21,1.13,olive,.05);
        }else tag(.983,0,.332,.51,.22);
        break;
      }
      default: throw Error('Unknown stock geometry: '+id);
    }
  }

  function renderer(canvas,{mesh,texture}){
    const c=canvas.getContext('2d');
    const vertices=[...new Set(mesh.flatMap(t=>[t.a,t.b,t.c]))];
    const center=[0,1,2].map(i=>{
      const values=vertices.map(p=>p[i]);
      return (Math.min(...values)+Math.max(...values))/2;
    });
    let radius=0;
    for(const p of vertices){
      for(let i=0;i<3;i++)p[i]-=center[i];
      radius=Math.max(radius,Math.hypot(p[0],p[1],p[2]));
    }
    let image,zBuffer;
    return (yaw,pitch,zoom)=>{
      const w=canvas.width,h=canvas.height;
      if(!image||image.width!==w||image.height!==h){
        image=c.createImageData(w,h);
        zBuffer=new Float32Array(w*h);
      }
      const frame=image.data;
      frame.fill(0);zBuffer.fill(-Infinity);
      const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),
        scale=Math.min(w,h)*.47*zoom/radius;
      for(const p of vertices){
        const z=cy*p[2]-sy*p[0];
        p.x=w*.5+(cy*p[0]+sy*p[2])*scale;
        p.y=h*.5-(cx*p[1]-sx*z)*scale;
        p.z=(sx*p[1]+cx*z)*scale;
      }
      for(const {a,b,c,rgb} of mesh){
        const bx=b.x-a.x,by=b.y-a.y,bz=b.z-a.z,cx=c.x-a.x,cy=c.y-a.y,cz=c.z-a.z;
        const nz=by*cx-bx*cy;
        if(nz<.001)continue;
        // Camera-space normals. Warm key at upper left, blue rim at the rear.
        const nx=bz*cy-by*cz,ny=bx*cz-bz*cx,len=Math.hypot(nx,ny,nz);
        const key=Math.max(0,(-.45*nx-.67*ny+.585*nz)/len);
        const rim=Math.max(0,(.59*nx-.66*ny-.35*nz)/len);
        const diffuse=rgb ? .48+.64*key+.22*rim : .89+.18*key;
        const shine=rgb?64*Math.pow(Math.max(0,(-.254*nx-.376*ny+.891*nz)/len),24)+37*rim:0;
        const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(w-1,Math.ceil(Math.max(a.x,b.x,c.x))),
          y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(h-1,Math.ceil(Math.max(a.y,b.y,c.y)));
        for(let y=y0;y<=y1;y++){
          const dy=y+.5-a.y;
          for(let x=x0;x<=x1;x++){
            const dx=x+.5-a.x,u=(dy*cx-dx*cy)/nz,v=(dx*by-dy*bx)/nz;
            if(u<-.00001||v<-.00001||u+v>1.00001)continue;
            const depth=a.z+u*bz+v*cz,i=y*w+x;
            if(depth<=zBuffer[i])continue;
            zBuffer[i]=depth;
            let col=rgb,j=0;
            if(!col){
              col=texture;
              const tx=Math.round(a[3]+u*(b[3]-a[3])+v*(c[3]-a[3]));
              const ty=Math.round(a[4]+u*(b[4]-a[4])+v*(c[4]-a[4]));
              j=(tx+ty*512)*4;
            }
            frame[4*i]=col[j]*diffuse+shine;
            frame[4*i+1]=col[j+1]*diffuse+shine;
            frame[4*i+2]=col[j+2]*diffuse+shine*1.14;
            frame[4*i+3]=255;
          }
        }
      }
      c.putImageData(image,0,0);
    };
  }

  function element(tag,name,content){
    const node=document.createElement(tag);node.className=name;
    if(content)node.textContent=content;
    return node;
  }
  function button(label,fn,name=''){
    const b=element('button',name,label);b.type='button';
    b.onclick=e=>{e.preventDefault();fn();};
    return b;
  }
  function inspect(items,start,place,original=false){
    const dialog=element('dialog','stock-bench');
    dialog.setAttribute('aria-labelledby','bench-name');
    const top=element('div','bench-top'),title=element('h2',''),serial=element('span',''),
      close=button('Закрыть ×',()=>dialog.close()),body=element('div','bench-body'),
      deck=element('div','bench-deck'),stage=element('div','bench-stage'),
      canvas=element('canvas',''),image=element('img',''),feedback=element('span','bench-message'),
      angle=element('output','bench-angle'),facts=element('div','bench-facts'),
      tabs=element('div','bench-tabs'),commands=element('div','bench-actions'),
      note=element('p','bench-note','Тяните модель или вращайте стрелками на клавиатуре.'),
      three=button('3D · Модель',()=>mode(false)),photo=button('Иллюстрация',()=>mode(true));
    let index=start,art=original,draw=null,drag=null,frame=0,yaw,pitch,zoom,request=0;
    title.id='bench-name';
    canvas.tabIndex=0;
    canvas.setAttribute('role','img');
    stage.append(canvas,image,feedback,angle);
    tabs.append(three,photo);
    const prev=button('← Назад',()=>load(index-1)),next=button('Далее →',()=>load(index+1));
    prev.hidden=next.hidden=items.length<2;
    top.append(serial,prev,next,close);
    body.append(deck,facts);deck.append(tabs,stage,commands,note);dialog.append(top,body);
    function refresh(){
      if(frame||art)return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        if(!dialog.open||art)return;
        const w=stage.clientWidth,h=stage.clientHeight;
        if(!w||!h)return;
        const ratio=Math.min(2,devicePixelRatio||1,Math.sqrt((drag?175000:500000)/(w*h)));
        const width=Math.round(w*ratio),height=Math.round(h*ratio);
        if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
        draw(yaw,pitch,zoom);
        angle.value=[yaw,pitch].map(v=>String((Math.round(v*180/pi)%360+360)%360).padStart(3,'0')+'°').join(' / ');
      });
    }
    function reset(){
      const tin=items[index].id in stamps;
      yaw=tin ? .29:-.48;pitch=tin?-.53:.31;zoom=1;refresh();
    }
    function zoomBy(amount){zoom=Math.max(.65,Math.min(2.4,zoom+amount));refresh();}
    function turn(dx,dy){yaw+=dx;pitch+=dy;refresh();}
    commands.append(button('↶',()=>turn(-pi/4,0)),button('↷',()=>turn(pi/4,0)),button('Сбросить вид',reset),
      button('−',()=>zoomBy(-.2)),button('+',()=>zoomBy(.2)));
    ['Влево','Вправо','Сбросить вид','Отдалить','Приблизить'].forEach((value,i)=>commands.children[i].setAttribute('aria-label',value));
    const turns={ArrowLeft:[-.14,0],ArrowRight:[.14,0],ArrowUp:[0,.14],ArrowDown:[0,-.14]};
    dialog.onkeydown=e=>{
      if(!art&&Object.hasOwn(turns,e.key)){e.preventDefault();turn(...turns[e.key]);}
    };
    canvas.onpointerdown=e=>{
      if(drag||e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);drag=e;
    };
    canvas.onpointermove=e=>{
      if(drag?.pointerId!==e.pointerId)return;
      turn((e.clientX-drag.clientX)*.013,(e.clientY-drag.clientY)*.013);drag=e;
    };
    canvas.onlostpointercapture=()=>{drag=null;refresh();};
    canvas.onwheel=e=>{e.preventDefault();zoomBy(Math.sign(-e.deltaY)*.1);};
    async function mode(viewArt){
      const g=items[index],version=++request;
      art=viewArt&&photos.has(g.id);photo.hidden=!photos.has(g.id);
      three.setAttribute('aria-pressed',String(!art));photo.setAttribute('aria-pressed',String(art));
      canvas.hidden=commands.hidden=note.hidden=angle.hidden=art;
      image.hidden=feedback.hidden=true;image.removeAttribute('src');
      if(!art){refresh();return;}
      feedback.textContent='Чтение архива…';feedback.hidden=false;
      try{
        const src=await illustration(g.id);
        if(version!==request)return;
        if(!src)throw Error();
        image.alt=g.name+' · иллюстрация из старого терминала';
        image.src=src;await image.decode();
        if(version!==request)return;
        feedback.hidden=true;image.hidden=false;
      }catch{
        if(version===request)feedback.textContent='Архив не прочитан. Откройте иллюстрацию ещё раз.';
      }
    }
    function load(i){
      index=(i+items.length)%items.length;
      const g=items[index],market=g.market[place],db=window.PPKCatalog;
      serial.textContent='ОСМОТР  /  '+String(index+1).padStart(2,'0')+'  ·  '+items.length;
      title.textContent=g.name;canvas.setAttribute('aria-label','Объёмная модель · '+g.name);
      facts.replaceChildren(element('small','',db.types[g.type]+'  /  '+g.rarity),title,
        element('b','',[g.companyName,g.line].filter(Boolean).join(' · ')),
        element('p','',g.summary),element('small','',db.places[place]+'  /  '+g.talons.join(' / ')),
        element('p','',market.exchange));
      if(g.note)facts.append(element('p','bench-aside',g.note));
      facts.scrollTop=body.scrollTop=0;
      draw=renderer(canvas,model(g));reset();mode(art);
    }
    const observer=new ResizeObserver(refresh);
    dialog.onclose=()=>{
      request++;cancelAnimationFrame(frame);observer.disconnect();dialog.remove();draw=null;
    };
    dialog.onclick=e=>{
      if(e.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    };
    document.body.append(dialog);dialog.showModal();load(index);observer.observe(stage);
  }
  window.PPKShowcase=Object.freeze({
    mount(summary,info,items,index,place){
      const g=items[index],inspectButton=button('3D',()=>inspect(items,index,place),'stock-model');
      inspectButton.setAttribute('aria-label','Осмотреть в 3D · '+g.name);
      inspectButton.title='Осмотреть в 3D';
      summary.append(inspectButton);
      const tools=element('div','stock-inspect');
      tools.append(button('Осмотреть в 3D',()=>inspect(items,index,place)));
      if(photos.has(g.id))tools.append(button('Иллюстрация',()=>inspect(items,index,place,true)));
      info.prepend(tools);
    }
  });
})();

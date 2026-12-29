// The still and its effects share one camera. A scene owns its listeners and
// CSS timelines, so leaving the chapter never starts a cut in a later scene.
(() => {
  'use strict';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function layer(parent,name,tag='div'){
    const el=document.createElement(tag);
    el.className='shot-'+name;
    parent.append(el);
    return el;
  }
  function picture(parent,src,css='plate'){
    const img=layer(parent,css,'img');
    img.alt='';img.draggable=false;img.decoding='async';img.src=src;
    return img;
  }
  // The lens and all depth planes sample the same damped displacement.
  // Stop sampling once settled. A touch may still scroll the questionnaire.
  function look(frame){
    let x=0,y=0,tx=0,ty=0,last=0,job=0;
    const clamp=n=>Math.max(-.5,Math.min(.5,n));
    function focus(t){
      job=0;
      if(!frame.isConnected)return;
      const weight=1-Math.exp(-Math.max(1,t-last)/138);
      last=t;
      if(reduce.matches)tx=ty=0;
      x+=(tx-x)*weight;y+=(ty-y)*weight;
      if(Math.abs(x-tx)+Math.abs(y-ty)<.0008||reduce.matches){x=tx;y=ty;}
      else job=requestAnimationFrame(focus);
      frame.style.setProperty('--look-x',x.toFixed(4));
      frame.style.setProperty('--look-y',y.toFixed(4));
    }
    function aim(a,b){
      tx=a;ty=b;
      if(!job){last=performance.now();job=requestAnimationFrame(focus);}
    }
    function move(e){
      if(reduce.matches||!e.isPrimary)return;
      const r=frame.getBoundingClientRect();
      if(r.width&&r.height)aim(clamp((e.clientX-r.left)/r.width-.5),clamp((e.clientY-r.top)/r.height-.5));
    }
    frame.onpointermove=frame.onpointerdown=move;
    frame.onpointerleave=frame.onpointercancel=()=>aim(0,0);
    frame.onpointerup=e=>{if(e.pointerType!=='mouse')aim(0,0)};
  }
  // Each inflorescence grows along an individual stem from the rib cage.
  // Local coordinates track the 1920 × 1080 plate, even on a narrow phone.
  function lilies(parent){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 1920 1080');
    svg.setAttribute('class','shot-flowers');
    let markup='';
    const blooms=[
      [967,756,884,590,.85,-17],[1024,742,1072,560,1.08,20],
      [930,664,964,480,1.1,-13],[973,572,881,414,.69,-21],
      [974,715,991,613,1.16,12],[1001,663,1107,671,.65,22],
      [929,718,864,701,.56,-9],[949,604,1033,377,.62,22],
      [953,733,924,644,.81,-16],[967,498,982,323,.48,6]
    ];
    blooms.forEach(([x,y,a,b,size,tilt],i)=>{
      const delay=(2.05+i*.285).toFixed(2);
      const bend=x+(i%2?34:-32);
      const stem='M'+x+' '+y+' Q'+bend+' '+(y*.44+b*.56)+' '+a+' '+b;
      markup+='<g style="--at:'+delay+'s"><path class="stem" d="'+stem+'" pathLength="1" stroke="#262416" stroke-width="8"/>'+
        '<path class="stem" d="'+stem+'" pathLength="1" stroke="#969335" stroke-width="3"/>'+
        '<g transform="translate('+a+' '+b+') rotate('+tilt+') scale('+size+')"><g class="corolla">';
      for(let k=0;k<6;k++){
        const angle=(k*60+i*31)*Math.PI/180;
        const dx=31*Math.cos(angle),dy=16*Math.sin(angle)-13;
        markup+='<g transform="translate('+dx+' '+dy+') rotate('+(dx*.95)+')"><path d="M0 0L'+(-dx)+' '+(-dy)+'" stroke="#8c2517" stroke-width="4"/>';
        for(let p=0;p<6;p++){
          const color=['#87101a','#ba1720','#fa5333','#c71018','#ed311f','#b30716'][(p+k+i)%6];
          markup+='<g transform="rotate('+(p*60+k*13)+')"><path d="M0 1C-5 -3 -20 -10 -12 -24S8 -31 5 -46C16 -30 -5 -24 -2 -17Q6 -4 0 1" fill="'+color+'" stroke="#670d12" stroke-width="1"/>'+
            '<path d="M0 0Q-7 -4 -9 -17" fill="none" stroke="#ff9a5c" stroke-width="1.25"/></g>';
        }
        for(let n=0;n<6;n++){
          const tx=(n-2.5)*15,ty=-53+Math.abs(tx)*.45;
          markup+='<path d="M0 0 Q'+tx+' -12 '+tx+' '+ty+'" fill="none" stroke="#e63426" stroke-width="1.6"/><ellipse cx="'+tx+'" cy="'+ty+'" rx="2.8" ry="1.5" fill="#ffb951"/>';
        }
        markup+='</g>';
      }
      markup+='</g></g></g>';
    });
    svg.innerHTML=markup;
    parent.append(svg);
  }
  const extra=file=>'../room/media/origin-'+file+'.webp';
  function ready(img){
    if(img.decode)return img.decode();
    return new Promise((ok,fail)=>{
      if(img.complete)return img.naturalWidth?ok():fail();
      img.onload=ok;img.onerror=fail;
    });
  }
  function create(id,src,chosen){
    const frame=document.createElement('div');
    frame.className='en-shot';
    frame.dataset.shot=id;
    frame.setAttribute('aria-hidden','true');
    const camera=layer(frame,'camera'),stage=layer(camera,'stage');
    const base=picture(stage,src);
    const source=file=>{
      const img=picture(frame,extra(file),'source');
      img.hidden=true;
      return img;
    };
    let next,forest,ice,journey;
    if(id==='courier'||id==='veteran'){
      journey=window.PPKJourney?.prepare({frame,stage,id,src,chosen,layer,picture,extra});
    }else if(id==='seed'){
      const glass=layer(stage,'glass');
      picture(glass,src);
      layer(glass,'lamp');
      if(chosen)lilies(glass);
      layer(glass,'glint');
    }else if(id==='tribe'){
      picture(camera,src,'riders');
      if(chosen&&!reduce.matches)ice=source('hoarfrost');
    }else if(id==='winter'&&chosen){
      next=source('wraith');forest=source('signal');
    }else if(id==='depot'&&chosen){
      const album=layer(stage,'memory');
      next=picture(album,extra('heiress'),'second');
      layer(stage,'light');
    }else if(id==='custom'){
      picture(camera,src,'leaves');
      if(chosen){
        const lights=layer(stage,'headlights');
        layer(lights,'beam left');layer(lights,'beam right');layer(lights,'afterglow');
      }
    }
    if(['depot','veteran','winter','seed','custom'].includes(id))layer(frame,'reflection');
    look(frame);

    // Expose the opening still as soon as possible. Never start a cut until
    // all its layers have decoded. A missing second frame leaves a still.
    const decoded=Array.from(frame.querySelectorAll('img'),img=>ready(img).catch(()=>{}));
    decoded[0].then(()=>{
      if(!base.naturalWidth){frame.hidden=true;return;}
      frame.classList.add('exposed');
    });
    Promise.all(decoded).then(()=>{
      if(!base.naturalWidth||!frame.isConnected)return;
      frame.querySelectorAll('img').forEach(img=>{if(!img.naturalWidth)img.remove()});
      if(chosen)frame.classList.add('chosen');
      if(id==='tribe')window.PPKFrost?.(frame,chosen,ice);
      if(next?.naturalWidth){
        if(id==='winter')window.PPKExposures?.interference(frame,next,forest);
        else frame.classList.add('second-ready');
      }
      journey?.(reduce.matches);
    });
    return frame;
  }
  window.PPKSceneArt={create};
})();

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
  function look(frame){
    // CSS eases back to centre on pointer exit. Touch scrolling stays native.
    const move=e=>{
      if(reduce.matches)return;
      const r=frame.getBoundingClientRect();
      frame.style.setProperty('--look-x',((e.clientX-r.left)/r.width-.5).toFixed(3));
      frame.style.setProperty('--look-y',((e.clientY-r.top)/r.height-.5).toFixed(3));
    };
    const reset=()=>{
      frame.style.removeProperty('--look-x');frame.style.removeProperty('--look-y');
    };
    frame.onpointermove=move;
    frame.onpointerleave=frame.onpointercancel=reset;
  }
  // Seamless, two-depth snow. Render flakes once, then let the compositor
  // move the tiles. No permanent canvas loop or timer to clean up.
  function snow(parent){
    for(let i=0;i<2;i++){
      const pane=layer(parent,i?'near':'far');
      const c=layer(pane,'snow','canvas');
      const w=1200,h=535;
      c.width=w*1.5;c.height=h*2;
      const g=c.getContext('2d');
      if(!g)continue;
      g.strokeStyle='#f9ffff';g.lineCap='round';
      for(let j=0;j<(i?52:215);j++){
        const x=Math.random()*w/2,y=Math.random()*h;
        const size=(.25+Math.random()*.95)*(i?3.9:1.6);
        g.globalAlpha=.34+.65*Math.random();
        g.lineWidth=size;g.beginPath();
        for(const k of [-1,0,1,2])for(const offset of [0,w/2,w,w*1.5]){
          g.moveTo(x+offset,y+k*h);g.lineTo(x+offset-size*.55,y+k*h+size*.7);
        }
        g.stroke();
      }
    }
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
  function create(id,src,chosen){
    const frame=document.createElement('div');
    frame.className='en-shot';
    frame.dataset.shot=id;
    frame.setAttribute('aria-hidden','true');
    const camera=layer(frame,'camera'),stage=layer(camera,'stage');
    const base=picture(stage,src);
    const extra=file=>'../media/origin-'+file+'.webp';
    let next, courier;
    if(id==='courier'){
      const traveller=layer(frame,'traveller');
      courier=picture(traveller,extra('selena'),'courier');
    }else if(id==='seed'){
      const glass=layer(stage,'glass');
      picture(glass,src);
      layer(glass,'lamp');
      if(chosen)lilies(glass);
      layer(glass,'glint');
    }else if(id==='tribe'){
      picture(camera,src,'riders');
      if(!reduce.matches)snow(frame);
      if(chosen)window.PPKFrost(frame);
    }else if(id==='winter'&&chosen){
      next=picture(stage,extra('static'),'signal');
      next.hidden=true;
    }else if((id==='depot'||id==='veteran')&&chosen){
      next=picture(stage,extra(id==='depot'?'heiress':'road'),'second');
      layer(stage,'light');
    }else if(id==='custom'){
      picture(camera,src,'leaves');
      if(chosen){
        const lights=layer(stage,'headlights');
        layer(lights,'beam left');layer(lights,'beam right');layer(lights,'afterglow');
      }
    }
    if(['depot','veteran','winter'].includes(id))layer(frame,'reflection');
    look(frame);
    // Keep the first plate visible even if the second one is slow or missing.
    // Wait for decode before the clock begins, including on software renderers.
    const ready=img=>img.decode?img.decode():new Promise((resolve,reject)=>{
      if(img.complete)return img.naturalWidth?resolve():reject();
      img.onload=resolve;img.onerror=reject;
    });
    const stills=Array.from(frame.querySelectorAll('img')).filter(img=>img!==next);
    Promise.allSettled(stills.map(ready)).then(()=>{
      if(!base.naturalWidth){frame.hidden=true;return;}
      for(const img of stills)if(!img.naturalWidth)img.remove();
      frame.classList.add('exposed');
      if(chosen)frame.classList.add('chosen');
      if(chosen&&courier?.naturalWidth&&!reduce.matches)window.PPKExposures.shadow(courier);
      if(next)ready(next).then(()=>{
        if(id==='winter')window.PPKExposures.interference(frame,next);
        else frame.classList.add('second-ready');
      }).catch(()=>next.remove());
    });
    return frame;
  }
  window.PPKSceneArt={create};
})();

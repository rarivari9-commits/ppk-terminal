(() => {
  'use strict';
  const W = 2048, H = 987;
  const media = name => 'media/intro-depth-' + name + '.webp';
  window.PPK_INTRO_PLATES = {width: W, height: H, poster: 'media/intro-hangar.webp'};

  // Coordinates are in the artist's original frame. Each cutout has its own
  // alpha and restored surface underneath, including the hidden length of the belt.
  const plates = [
    ['hall', 0, 0, W, H, 5],
    ['posts', 391, 352, 1310, 635, -7],
    ['truck', 402, 26, 1166, 961, -19],
    ['lamps', 582, 308, 899, 259, -19],
    ['equipment', 148, 600, 1774, 387, -27],
    ['barrier', 11, 645, 2014, 342, -43],
    ['figure', 839, 355, 477, 632, -54],
    ['chain-left', 441, 0, 71, 493, -35],
    ['chain-right', 1493, 0, 96, 493, -32]
  ];
  const lights = [
    [176,99,72,324,714], [354,295,46,445,790], [346,549,34,382,928],
    [1840,161,65,1622,707], [1617,357,44,1455,803], [1758,504,34,1638,870]
  ];
  function canvas(w,h) {
    const c=document.createElement('canvas'); c.width=w; c.height=h; return c;
  }
  function pose(el,x,y,tail='') {
    const css='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)'+tail;
    if(el.style.transform!==css)el.style.transform=css;
  }
  function addCanvas(root,name,ratio) {
    const c=canvas(Math.round(W*ratio),Math.round(H*ratio));
    c.className='intro-depth-fx';c.dataset.introLayer=name;
    c.style.width=W+'px';c.style.height=H+'px';root.append(c);
    return c;
  }
  // Prepaint the broad shafts once, behind the machinery: light can only be seen
  // where the windows have an unobstructed path through the volume of the hangar.
  function windowLight(root) {
    const c=addCanvas(root,'window-light',.5), g=c.getContext('2d');
    g.scale(.5,.5);
    for(const [x,y,w,ex,ey] of lights){
      const angle=-Math.atan2(ex-x,ey-y), length=Math.hypot(ex-x,ey-y);
      g.save();g.translate(x,y);g.rotate(angle);
      for(let j=0;j<15;j++){
        const f=(j+.5)/15, near=w*(.22+.72*f), far=w*(.65+1.28*f);
        const grad=g.createLinearGradient(0,0,0,length);
        grad.addColorStop(0,'rgba(255,230,180,.014)');grad.addColorStop(.23,'rgba(255,221,179,.012)');
        grad.addColorStop(.78,'rgba(251,215,188,.004)');grad.addColorStop(1,'rgba(246,217,183,0)');
        g.fillStyle=grad;g.beginPath();g.moveTo(-near,0);g.lineTo(near,0);g.lineTo(far,length);g.lineTo(-far,length);g.closePath();g.fill();
      }
      g.restore();
    }
    return c;
  }
  function particles(root,near) {
    const ratio=near?.65:.48, c=addCanvas(root,near?'near-dust':'window-dust',ratio);
    const g=c.getContext('2d');g.scale(ratio,ratio);
    let seed=near?7919:1013;
    function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
    const flecks=Array.from({length:near?23:76},(_,i)=>{
      const [x,y,w,ex,ey]=lights[i%lights.length], f=rand(), u=(rand()-.5)*w*(1+f*1.4);
      return {x:near?rand()*W:x+(ex-x)*f+u,y:near?rand()*H:y+(ey-y)*f, radius:(near?1.0:.65)+rand()*(near?1.25:1),
        speed:2.6+rand()*4.8,phase:rand()*6.283, intensity:(near?.11:.19)+rand()*.21, warm:rand()>.25};
    });
    let last=-1,lastVisible=true;
    return function draw(p){
      const visible=!p.reduced;
      if(visible!==lastVisible){c.hidden=!visible;lastVisible=visible;}
      if(!visible || p.t-last<1/24 && last>=0)return;
      last=p.t;g.clearRect(0,0,W,H);
      for(const f of flecks){
        const time=p.t*f.speed/25+f.phase, depth=near?-60:1;
        const x=f.x+Math.sin(time)*16+Math.cos(time*.42)*8+p.x*depth;
        const y=f.y+Math.cos(time*.67)*13+p.y*depth*.49;
        g.fillStyle=f.warm?'#ffe7bb':'#dbdfdf';g.globalAlpha=f.intensity*(.49+.49*Math.sin(time*.6)**2);
        g.beginPath();g.ellipse(x,y,f.radius,f.radius*(near?.74:.9),time*.15,0,Math.PI*2);g.fill();
      }
      g.globalAlpha=1;
    };
  }
  function mount(stage,assetURL) {
    const root=document.createElement('div');root.className='intro-depth-scene';stage.append(root);
    root.setAttribute('aria-hidden','true');
    // The original full painting is the loading/error poster. Switch all planes together.
    root.style.backgroundImage='url("'+assetURL(window.PPK_INTRO_PLATES.poster)+'")';
    const composite=document.createElement('div');composite.className='intro-depth-composite';root.append(composite);
    let dead=false, complete=false, windowBeam, backDust, frontDust, personCanvas, personCtx, lastHair=-1;
    const jobs=[], layers=[];
    for (const [key,x,y,w,h,depth] of plates) {
      const el=document.createElement('div');el.dataset.introLayer=key;el.className='intro-depth-plane';
      Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      composite.append(el);const img=new Image();img.decoding='async';img.alt='';img.draggable=false;el.append(img);
      jobs.push(new Promise(resolve=>{img.onload=()=>resolve(true);img.onerror=()=>resolve(false);
        img.src=assetURL(key==='lamps'?'media/intro-lamps.webp':media(key));}));
      const layer={el,img,key,depth};layers.push(layer);
      if(key==='hall'){windowBeam=windowLight(composite);backDust=particles(composite,false);}
      if(key==='lamps')el.style.opacity='0';
      if(key==='figure'){
        personCanvas=canvas(w,h);personCtx=personCanvas.getContext('2d');
        personCanvas.hidden=true;el.append(personCanvas);
      }
    }
    frontDust=particles(composite,true);
    let latest={x:0,y:0,t:0,shakeX:0,shakeY:0,glow:0,reduced:false};
    function drawing(p) {
      latest=p;if(dead||!complete)return;
      for(const {el,img,key,depth} of layers){
        let x=p.x*depth,y=p.y*depth*.48,extra='';
        if(key==='hall')extra=' scale(1.022)';
        if(key==='truck'||key==='lamps'){x+=p.shakeX;y+=p.shakeY;}
        if(key==='lamps')el.style.opacity=p.glow.toFixed(3);
        if(key.startsWith('chain')){
          y=0; // The fastener stays at the roof as the chain pivots below it.
          const left=key==='chain-left', angle=p.reduced?0:(Math.sin(p.t*(left?.53:.42)+(left?1:4))*.16+p.x*(left?-.28:-.18));
          extra=' rotate('+angle.toFixed(3)+'deg)';
        }
        if(key==='figure'){
          if(personCtx && !p.reduced){
            if(lastHair<0||p.t-lastHair>=1/24){
              lastHair=p.t;
              personCtx.clearRect(0,0,personCanvas.width,personCanvas.height);
              // Move a single silhouette. Integer destination rows meet without gaps;
              // hat and legs stay still, and no copy of the hair remains behind.
              personCtx.drawImage(img,0,0,477,91,0,0,477,91);
              for(let top=91;top<396;top+=4){
                const h=Math.min(4,396-top), v=(top-91)/305;
                const a=Math.sin(v*Math.PI)**1.35;
                const drift=a*(2.65*Math.sin(p.t*1.36-v*3)+.71*Math.sin(p.t*2-v*5.5)+.6*p.x);
                personCtx.drawImage(img,0,top,477,h,drift,top,477,h);
              }
              personCtx.drawImage(img,0,396,477,236,0,396,477,236);
            }
            personCanvas.hidden=false;img.hidden=true;
          }else{personCanvas.hidden=true;img.hidden=false;}
        }
        pose(el,x,y,extra);
      }
      pose(windowBeam,p.x*1.5,p.y*1.0,' scale(1.014)');
      backDust(p);frontDust(p);
    }
    const ready=Promise.all(jobs).then(ok=>{
      if(dead)return false;
      if(ok.some(v=>!v))return false;
      complete=true;drawing(latest);composite.style.visibility='visible';root.style.backgroundImage='none';
      return true;
    });
    return {ready,render:drawing,destroy(){dead=true;root.remove();if(personCanvas){personCanvas.width=personCanvas.height=1;}}};
  }
  window.PPK_INTRO_DEPTH={mount};
})();

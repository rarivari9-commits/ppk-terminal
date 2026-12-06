(() => {
  'use strict';
  const W = 2048, H = 987;
  const media = name => 'media/intro-depth-' + name + '.webp';
  window.PPK_INTRO_PLATES = {width: W, height: H, poster: 'media/intro-hangar.webp', ambient: media('hall')};

  // Coordinates are in the artist's original frame. Each cutout has its own
  // alpha and restored surface underneath, including the hidden length of the belt.
  const plates = [
    ['hall', 0, 0, W, H, 5],
    ['cartons', 1627, 786, 248, 130, -2],
    ['lift-left', 134, 351, 399, 621, -13],
    ['lift-right', 1420, 351, 285, 621, -13],
    ['truck', 402, 26, 1166, 961, -19],
    ['lamps', 582, 308, 899, 259, -19],
    ['toolbox-right', 1690, 835, 283, 100, -27],
    ['barrier', 11, 645, 2014, 342, -43],
    ['figure', 839, 355, 477, 632, -54],
  ];
  const lights = [
    [151,108,72,316,714], [335,291,46,445,790], [329,551,34,382,928],
    [1821,161,65,1622,707], [1620,352,44,1455,803], [1756,494,34,1638,870], [1693,565,30,1547,934]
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
    c.drawMotes = function draw(p){
      const visible=!p.reduced;
      if(visible!==lastVisible){c.hidden=!visible;lastVisible=visible;}
      if(!visible || p.t-last<1/24 && last>=0)return;
      last=p.t;g.clearRect(0,0,W,H);
      for(const f of flecks){
        const time=p.t*f.speed/25+f.phase, depth=near?-60:0;
        const x=f.x+Math.sin(time)*16+Math.cos(time*.42)*8+p.x*depth;
        const y=f.y+Math.cos(time*.67)*13+p.y*depth*.49;
        g.fillStyle=f.warm?'#ffe7bb':'#dbdfdf';g.globalAlpha=f.intensity*(.49+.49*Math.sin(time*.6)**2);
        g.beginPath();g.ellipse(x,y,f.radius,f.radius*(near?.74:.9),time*.15,0,Math.PI*2);g.fill();
      }
      g.globalAlpha=1;
    };
    return c;
  }
  function mount(stage,assetURL) {
    const root=document.createElement('div');root.className='intro-depth-scene';stage.append(root);
    // The original full painting is the loading/error poster. Switch all planes together.
    root.style.backgroundImage='url("'+assetURL(window.PPK_INTRO_PLATES.poster)+'")';
    const composite=document.createElement('div');composite.className='intro-depth-composite';root.append(composite);
    let disposed = false, complete = false, windowBeam, backDust;
    let figure, notice;
    const jobs = [], layers = [];
    for (const [key,x,y,w,h,depth] of plates) {
      const el = document.createElement('div');
      el.className = 'intro-depth-plane';
      el.dataset.introLayer = key;
      Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      composite.append(el);
      layers.push({el,key,depth});

      if (key === 'figure') {
        figure = window.PPKIntroFigure.mount(el, assetURL);
        jobs.push(figure.ready);
      } else {
        const img = new Image();
        img.decoding = 'async'; img.alt = ''; img.draggable = false;
        el.append(img);
        jobs.push(new Promise(resolve => {
          img.onload = () => resolve(true);
          img.onerror = () => resolve(false);
          img.src = assetURL(key === 'lamps' ? 'media/intro-lamps.webp' : media(key));
        }));
      }
      if (key === 'barrier') {
        notice = window.PPKIntroBarrier.mount(el, stage, assetURL);
        jobs.push(notice.ready);
      }
      if (key === 'lamps') el.style.opacity = '0';
      if (key === 'hall') {
        windowBeam = windowLight(composite);
        backDust = particles(composite, false);
      }
    }
    const chains = window.PPKIntroChains.mount(composite, stage, lights);
    const frontDust = particles(composite, true);
    let latest = {x:0,y:0,t:0,shakeX:0,shakeY:0,glow:0,reduced:false};

    function render(p) {
      latest = p;
      if (disposed || !complete) return;
      for (const {el,key,depth} of layers) {
        const vehicle = key === 'truck' || key === 'lamps';
        pose(el, p.x * depth + (vehicle ? p.shakeX : 0),
          p.y * depth * .48 + (vehicle ? p.shakeY : 0), key === 'hall' ? ' scale(1.022)' : '');
        if (key === 'lamps') el.style.opacity = p.glow.toFixed(3);
      }
      figure.render(p);
      chains.render(p);
      pose(windowBeam,p.x*5,p.y*2.4,' scale(1.022)');
      pose(backDust,p.x*5,p.y*2.4,' scale(1.022)');
      backDust.drawMotes(p);
      frontDust.drawMotes(p);
    }
    const ready = Promise.all(jobs).then(results => {
      if (disposed || !results.every(Boolean)) return false;
      complete = true;
      render(latest);
      composite.style.visibility = 'visible';
      root.style.backgroundImage = 'none';
      return true;
    });
    function destroy() {
      disposed = true;
      chains.destroy();
      figure.destroy();
      notice.destroy();
      root.remove();
    }
    return {ready, render, destroy};
  }
  window.PPK_INTRO_DEPTH = {mount};
})();

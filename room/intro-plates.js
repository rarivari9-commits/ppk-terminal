// Each image is a registered crop of the same illustration. Depth affects the
// camera, while engine motion is applied only to the cab and its two lit lenses.
(() => {
  'use strict';
  const width = 2048, height = 987;
  const restored = new Set(['hall','cab','chassis']);
  const file = key => 'media/cover' + (restored.has(key) ? '21' : '20') + '-' + key + '.webp';
  window.PPK_INTRO_PLATES = {width, height, poster:file('original')};

  const windows = [[162,111],[344,294],[351,550],[1820,159],[1622,353],[1763,494],[1680,544]];
  function dust(composite) {
    const canvas = document.createElement('canvas');
    canvas.className = 'intro-depth-fx';
    canvas.width = width / 2; canvas.height = Math.ceil(height / 2);
    canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
    canvas.setAttribute('aria-hidden','true');
    composite.append(canvas);
    const g = canvas.getContext('2d');
    let seed = 5724;
    const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
    const motes = Array.from({length:42}, (_,i) => {
      const [x,y] = windows[i % windows.length];
      const distance = 28 + rand()*360;
      return [x + (width/2-x)*distance*.00038 + (rand()-.5)*64, y+distance, rand()*6.28, .56+rand()*.65];
    });
    let last = -1;
    return p => {
      if (!g) return;
      canvas.hidden = p.reduced;
      if (p.reduced || p.t >= last && p.t-last < 1/18) return;
      last = p.t;
      g.setTransform(.5,0,0,.5,0,0); g.clearRect(0,0,width,height);
      for(const [x,y,phase,radius] of motes) {
        const a = p.t*.24 + phase;
        g.fillStyle = 'rgba(255,238,211,' + (.10 + .13*Math.sin(a)**2) + ')';
        g.beginPath(); g.arc(x+Math.sin(a)*8,y+Math.cos(a*.74)*5,radius,0,Math.PI*2); g.fill();
      }
    };
  }
  function mount(stage,assetURL) {
    const root = document.createElement('div');
    root.className = 'intro-depth-scene';
    root.style.backgroundImage = 'url("'+assetURL(file('original'))+'")';
    const composite = document.createElement('div');
    composite.className = 'intro-depth-composite'; composite.setAttribute('aria-hidden','true');
    root.append(composite); stage.append(root);
    const jobs = [], planes = [];
    let drawDust, disposed = false, loaded = false;
    let pose = {x:0,y:0,t:0,shakeX:0,shakeY:0,glow:0,reduced:false};
    for(const [key,x,y,w,h,depth] of window.PPK_COVER_LAYERS) {
      const img = new Image();
      img.className = 'intro-depth-plane'; img.dataset.introLayer = key;
      img.draggable = false; img.alt = ''; img.decoding='async';
      Object.assign(img.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      if (key === 'hair') img.style.transformOrigin = (1021-x)+'px '+(452-y)+'px';
      if (key === 'lamps') img.style.opacity = '0';
      jobs.push(new Promise(resolve => {
        img.onload = async () => {
          try {
            if (img.decode) await img.decode();
            resolve(true);
          } catch { resolve(false); }
        };
        img.onerror = () => resolve(false);
        img.src = assetURL(file(key));
      }));
      composite.append(img); planes.push({key,img,depth});
      if (key === 'hall') drawDust = dust(composite);
    }
    function render(p) {
      pose = p;
      if (!loaded || disposed) return;
      for(const {key,img,depth} of planes) {
        const cameraX = p.reduced ? 0 : p.x*depth;
        const cameraY = p.reduced ? 0 : p.y*depth*.43;
        const movingCab = !p.reduced && (key === 'cab' || key === 'lamps');
        const x = cameraX + (movingCab ? p.shakeX : 0);
        const y = cameraY + (movingCab ? p.shakeY : 0);
        let transform = 'translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)';
        if (key === 'hair' && !p.reduced) {
          // Skew around the hat brim, so even the longest tips travel just a few pixels.
          const wind = .32*Math.sin(p.t*1.22) + .14*Math.sin(p.t*.83+.6);
          transform += ' skewX('+wind.toFixed(3)+'deg)';
        }
        if (img.style.transform !== transform) img.style.transform = transform;
        if (key === 'lamps') img.style.opacity = p.glow.toFixed(3);
      }
      drawDust(p);
    }
    const ready = Promise.all(jobs).then(results => {
      if (disposed || !results.every(Boolean)) return false;
      loaded=true; render(pose);
      composite.style.visibility='visible'; root.style.backgroundImage='none';
      return true;
    });
    return {ready,render,destroy(){disposed=true;root.remove();}};
  }
  window.PPK_INTRO_DEPTH = {mount};
})();

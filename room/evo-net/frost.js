// За чертой костров. One exposure clock, one visible surface.
// A frame is either snowfall, a moving whiteout or a window, never two at once.
(() => {
  'use strict';
  const wind = 2.7, glass = 5.85, frozen = 8.25, touch = 10.4, end = 17;
  const white = '#e2edf4';
  const unit = n => Math.max(0, Math.min(1, n));
  function ramp(a, b, t) {
    const x = unit((t-a)/(b-a));
    return x*x*(3-2*x);
  }
  function sequence(seed) {
    return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  }
  function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d');
  }

  // Periodic value noise. Stretching the same field along different axes
  // produces windblown spindrift, advancing ice veins and wet, broken edges.
  function* field(w, h, nx, ny, levels, seed) {
    const random = sequence(seed), result = new Float32Array(w*h);
    for (let k=0, amplitude=.53; k<levels; k++, nx*=2, ny*=2, amplitude*=.54) {
      const row = new Float32Array(nx * ny);
      for (let i=0; i<row.length; i++) row[i] = random()*2-1;
      for (let y=0, i=0; y<h; y++) {
        if (y%36===0) yield;
        const fy = y*ny/h, a = Math.floor(fy), b = (a+1)%ny;
        const dy = ramp(0, 1, fy-a);
        for (let x=0; x<w; x++, i++) {
          const fx = x*nx/w, p = Math.floor(fx), q = (p+1)%nx;
          const dx = ramp(0, 1, fx-p);
          const u = row[a*nx+p]*(1-dx) + row[a*nx+q]*dx;
          const v = row[b*nx+p]*(1-dx) + row[b*nx+q]*dx;
          result[i] += (u*(1-dy)+v*dy)*amplitude;
        }
      }
    }
    return result;
  }

  function snowfall(g) {
    const random = sequence(58);
    const flakes = Array.from({length:220}, () => {
      const z = Math.pow(random(), 3);
      return [random()*1080, random()*480, .52+z*2.35, 29+z*81, random()*6.28, .23+random()*.52];
    });
    return (t, opacity) => {
      g.clearRect(0,0,1080,480);
      g.fillStyle = '#faffff';
      for (const [ox,oy,r,speed,phase,light] of flakes) {
        const x = (ox - t*speed*.67 + 11*Math.sin(phase+t*1.1) + 1080) % 1080;
        const y = (oy + t*speed + 4*Math.sin(phase+2*t)) % 480;
        g.globalAlpha = light*opacity*(.83+.17*Math.sin(phase+t*4));
        g.beginPath();
        g.ellipse(x,y,r*.75,r*1.25,.55,0,Math.PI*2);
        g.fill();
        if (r>1.8) {
          g.globalAlpha *= .29;
          g.beginPath();
          g.arc(x, y, r*1.6, 0, Math.PI*2);
          g.fill();
        }
      }
      g.globalAlpha = 1;
    };
  }

  function* blizzard(g) {
    // At ground level the blowing snow forms long rolling fronts. Each
    // sheet travels faster than the preceding one, from the right ridge.
    const w=360, h=160, cloud=surface(w,h), mist=cloud.createImageData(w,h);
    const billow=yield* field(w,h,3,7,5,9);
    const gust=yield* field(w,h,3,24,4,224);
    const random=sequence(731);
    for (let i=0; i<w*h; i++) {
      if (i%12000===0) yield;
      const density = unit(.55+billow[i]*.8+gust[i]*.43+random()*.07);
      mist.data[4*i]=105+150*density;
      mist.data[4*i+1]=132+123*density;
      mist.data[4*i+2]=163+92*density;
      mist.data[4*i+3]=255*density;
    }
    cloud.putImageData(mist,0,0);
    const spray=Array.from({length:460},()=>[random()*1450,random()*700,38+random()*127,random()]);
    return t => {
      g.clearRect(0,0,1080,480);
      const veil=ramp(0,2.38,t);
      g.fillStyle = white;
      g.globalAlpha = veil;
      g.fillRect(0,0,1080,480);
      g.save();
      g.transform(1,-.122,0,1,0,0);
      for (let i=0; i<3; i++) {
        const offset = (t*(375+311*i)+369*i) % 1400;
        const rise = 56*Math.sin(2*t+i*3);
        g.globalAlpha = ramp(.21*i,.97+.26*i,t)*.94;
        g.drawImage(cloud.canvas,-offset,rise-90,1400,785);
        g.drawImage(cloud.canvas,1400-offset,rise-90,1400,785);
      }
      g.lineWidth = 1.6;
      g.strokeStyle = '#f8ffff';
      for (const [ox,y,length,v] of spray) {
        const x = (ox-t*(1040+v*1160))%1450+1450;
        g.globalAlpha = (.14+.44*v)*ramp(.3,1.42,t);
        g.beginPath();
        g.moveTo(x,y);
        g.lineTo(x-length,y+Math.sin(y*.08+t*2)*4);
        g.stroke();
      }
      g.restore();
      const edge=1230-1160*t;
      const front=g.createLinearGradient(edge-550,0,edge+155,0);
      front.addColorStop(0,'transparent');
      front.addColorStop(1,'#000');
      g.globalAlpha=1;
      g.globalCompositeOperation='destination-in';
      g.fillStyle=front;
      g.fillRect(0,0,1080,480);
      g.globalCompositeOperation='source-over';
      g.fillStyle=white;
      g.globalAlpha=ramp(2.02,3.06,t);
      g.fillRect(0,0,1080,480);
      g.globalAlpha=1;
    };
  }

  // The pane is formed independently of any later contact. No paw bitmap
  // is sampled, blended or used as a seed to determine the freeze pattern.
  function* freeze(g, ice) {
    const w=270, h=120, cover=surface(w,h), pixels=cover.createImageData(w,h);
    const fronts=yield* field(w,h,7,3,5,51);
    for (let y=0, i=0; y<h; y++) for (let x=0; x<w; x++,i++) {
      const dx=x/w-.49, dy=y/h-.47;
      fronts[i]=unit(.95-1.6*Math.hypot(dx,dy)+fronts[i]*.41);
      pixels.data[4*i]=226;
      pixels.data[4*i+1]=237;
      pixels.data[4*i+2]=244;
    }
    return t => {
      g.drawImage(ice,0,0,1080,480);
      if (t>=frozen) return;
      const progress=ramp(glass,frozen,t)*1.44;
      for (let i=0; i<w*h; i++) {
        pixels.data[4*i+3]=255*(1-ramp(fronts[i],fronts[i]+.44,progress));
      }
      cover.putImageData(pixels,0,0);
      g.drawImage(cover.canvas,0,0,1080,480);
    };
  }

  // Four hooked digits and an opposing spur. The whole paw touches first.
  // Only the pressure pads warm the pane enough to leave water behind.
  const paw = 'M183 467 Q191 397 150 364 C131 349 114 313 98 301 Q78 286 61 282 Q36 275 21 239 Q38 253 59 252 C97 250 122 281 141 255 Q147 244 141 207 Q137 180 121 150 Q96 101 138 61 Q123 93 141 111 C169 139 162 215 190 210 Q201 208 206 145 Q209 99 224 66 Q244 20 279 17 Q251 36 250 71 C253 109 219 197 249 200 Q267 201 291 140 Q332 46 389 54 Q351 69 342 113 Q334 141 314 179 C287 224 304 245 335 210 Q392 148 454 160 Q407 174 393 212 Q378 238 350 258 Q329 275 306 337 Q276 390 315 467Z';
  const pads = [
    'M153 254 C141 223 194 216 217 214 Q244 206 272 213 C299 219 325 258 285 290 C261 312 252 265 219 278 C194 286 214 307 185 292 Q153 289 153 254Z',
    'M140 258 C177 249 206 279 220 355 C204 388 177 353 158 346 C131 326 130 289 140 258Z',
    'M214 349 Q221 317 259 310 Q282 305 298 268 C310 251 309 307 284 338 C255 371 214 390 214 349Z',
    'M139 256 Q128 280 109 267 Q75 244 44 260 C76 296 105 273 132 304Z',
    'M157 228 C132 194 147 187 125 146 Q107 109 130 81 C122 131 166 130 168 208 Q166 232 157 228Z',
    'M214 202 Q194 198 215 112 Q221 52 258 32 Q237 52 244 89 Q234 149 228 191 Q226 210 214 202Z',
    'M278 209 Q260 204 280 171 Q315 85 366 60 Q346 78 333 123 Q293 218 278 209Z',
    'M306 268 Q299 248 338 215 Q383 165 433 166 Q395 178 381 212 Q362 235 322 260 Q311 274 306 268Z'
  ];

  function* contact() {
    const w=480, h=480, wash=surface(w,h), shade=surface(w/2,h/2);
    const hand=new Path2D(paw);
    shade.scale(.5,.5);
    const density=shade.createLinearGradient(0,210,0,480);
    density.addColorStop(0,'#0b1725');
    density.addColorStop(.51,'#101d2d');
    density.addColorStop(1,'#101d2d00');
    shade.fillStyle=density;
    shade.filter='blur(6px)';
    shade.fill(hand);
    shade.globalAlpha=.68;
    shade.filter='blur(2px)';
    shade.fill(hand);
    yield;
    const pressureMap=surface(w/2,h/2);
    pressureMap.scale(.5,.5);
    for (const path of pads) pressureMap.fill(new Path2D(path));
    wash.filter='blur(1.6px)';
    wash.drawImage(pressureMap.canvas,0,0,w,h);
    wash.filter='none';
    wash.globalCompositeOperation='destination-out';
    wash.strokeStyle='#0004';
    wash.lineWidth=2;
    wash.stroke(new Path2D(
      'M147 318Q187 305 198 220M137 253Q204 247 279 228M129 254Q202 265 270 238'+
      'M218 228Q221 258 296 274M215 365Q249 322 298 307M248 374Q248 340 299 321'+
      'M135 152Q145 145 171 149M145 190Q151 182 166 186M198 124Q218 109 245 118'+
      'M201 163Q220 152 232 158M307 110Q320 106 337 119M276 173Q294 164 309 179'+
      'M356 192Q365 210 386 215M83 250Q82 277 72 287'
    ));
    wash.globalCompositeOperation='source-over';
    const pressure=wash.getImageData(0,0,w,h).data;
    const wet=wash.createImageData(w,h), random=sequence(147);
    const grain=yield* field(w,h,14,18,5,97);
    // Displace the edge, erode the centre and raise a broken rim of light.
    for (let y=10; y<h-30; y++) for (let x=10; x<w-10; x++) {
      const i=x+y*w;
      if (x===10 && y%24===0) yield;
      const ix=Math.round(grain[i]*6+random()*3);
      const iy=Math.round(grain[i+3600]*8+random()*4);
      const k=4*(i+ix+iy*w)+3;
      const p=pressure[k]/255;
      if (!p) continue;
      const q=grain[i]*.6+grain[i+220]*.29+random()*.4;
      const reflection=Math.max(0,(pressure[k+w*8]-pressure[k-w*8]))*(1.15+q);
      const tint=14+q*52+reflection+34*Math.exp(-Math.pow((y+x*.13-261)/19,2));
      const alpha=unit(.45+q*.18+p*.31)*ramp(.08,.51,p+q*.23);
      wet.data[4*i]=tint;
      wet.data[4*i+1]=tint+19;
      wet.data[4*i+2]=tint+35;
      wet.data[4*i+3]=255*alpha;
    }
    wash.putImageData(wet,0,0);
    yield;
    for (let i=0; i<9200; i++) {
      const x=Math.floor(random()*w),y=Math.floor(random()*h);
      const p=pressure[(x+y*w)*4+3];
      if (p<12 || (p>210 && random()<.42)) continue;
      const size=.38+Math.pow(random(),4)*2;
      wash.fillStyle='#061928ae';
      wash.beginPath();
      wash.arc(x,y,size,0,Math.PI*2);
      wash.fill();
      wash.fillStyle='#e7ffffde';
      wash.fillRect(x-size*.65,y-size*.8,size*.95,size*.67);
      if (size>1.55) wash.fillRect(x-size*.16,y+size*.54,size*.76,size*.32);
    }
    return (g,t) => {
      const down=ramp(0,.29,t), up=ramp(1.06,2.23,t);
      g.save();
      g.translate(437,17);
      g.scale(.94,.94);
      const warmth=ramp(.12,1.2,t);
      g.globalCompositeOperation='destination-out';
      g.globalAlpha=warmth*.43;
      g.drawImage(wash.canvas,0,0);
      g.globalCompositeOperation='source-over';
      g.globalAlpha=warmth;
      g.drawImage(wash.canvas,0,0);
      if (up<1) {
        g.globalAlpha=down*(1-up)*.87;
        g.translate(229,264+16*(1-down)+up*35);
        g.rotate(.056*(down-1)+.09*up);
        const size=.86+down*.14-up*.13;
        g.scale(size,size);
        g.drawImage(shade.canvas,-229,-264,w,h);
      }
      g.globalAlpha=1;
      for (const [x,y,delay,d] of [[76,276,2.4,46],[284,325,2.2,75],[201,356,1.46,101],[250,357,4.2,43],[329,244,2,46]]) {
        const run=ramp(delay,delay+d*.034,t);
        if (!run) continue;
        g.save();
        g.translate(x,y);
        const s=d*run;
        const bend=dy=>Math.sin(dy*.11+x)*1.24+Math.sin(dy*.24)*.8;
        g.strokeStyle='#1b364d68';
        g.lineWidth=2.2;
        g.beginPath();
        g.moveTo(0,0);
        for (let j=2; j<s; j+=2) g.lineTo(bend(j),j);
        g.stroke();
        g.translate(1,0);
        g.strokeStyle='#ecffff7d';
        g.lineWidth=1;
        g.stroke();
        g.translate(bend(s)-1,s);
        g.fillStyle='#1b364dbd';
        g.beginPath();
        g.ellipse(0,0,2.46,3.6,0,0,Math.PI*2);
        g.fill();
        g.fillStyle='#eafbffdf';
        g.fillRect(-1.5,-2,1.5,2);
        g.restore();
      }
      g.restore();
    };
  }

  window.PPKFrost = (frame, chosen, ice) => {
    const reduce=matchMedia('(prefers-reduced-motion:reduce)');
    if (reduce.matches || !frame.isConnected || frame.querySelector('.frost-pane')) return;
    const pane=document.createElement('div');
    pane.className='frost-pane';
    const width=Math.min(1350, Math.max(540, Math.round(frame.clientWidth*(devicePixelRatio||1))));
    const g=surface(width, Math.round(width/2.25));
    if (!g) return;
    g.scale(g.canvas.width/1080, g.canvas.height/480);
    pane.append(g.canvas);
    frame.append(pane);

    // Advance on visible frames, with bounded steps after a suspended tab.
    // Previewing a scenario never starts the storm, even after a long hover.
    const snow=snowfall(g), play=chosen && ice?.naturalWidth;
    let storm, frost, imprint, last, elapsed=0, held=false;
    // Prepare the next texture in small chunks on detached canvases. The
    // contact pass only starts building once the clean panel is complete.
    function* prepare() {
      storm=yield* blizzard(g);
      frost=yield* freeze(g,ice);
      while (!held) yield;
      imprint=yield* contact();
    }
    const jobs=prepare();
    function tick(now) {
      if (!frame.isConnected || !pane.isConnected) return;
      if (reduce.matches) { pane.remove(); return; }
      if (play && !imprint && (!frost || held)) {
        const deadline=performance.now()+3;
        do {
          if (jobs.next().done || (frost && !held)) break;
        } while (performance.now()<deadline);
      }
      if (last===undefined || now-last>=1000/32) {
        const limit=!storm && !held ? wind-.01 : !frost ? glass-.01 : !imprint ? touch-.01 : end;
        const delta=last===undefined ? 0 : Math.min(.09,(now-last)/1000);
        elapsed=play ? Math.min(elapsed+delta,limit) : elapsed+delta;
        last=now;
        if (!play || elapsed<wind) {
          snow(elapsed, play ? 1-ramp(wind-.53,wind,elapsed) : 1);
        } else if (elapsed<glass) {
          storm(elapsed-wind);
        } else if (elapsed<touch) {
          if (!held) frost(elapsed);
          held=elapsed>=frozen;
        } else {
          g.drawImage(ice,0,0,1080,480);
          imprint(g,elapsed-touch);
        }
      }
      if (!play || elapsed<end) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  };
})();

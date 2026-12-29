// «Неприкрытая жестокость». A second exposure forces its way through the
// wreck footage. The throat, eye and breath share the portrait's transform.
(() => {
  'use strict';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=n=>Math.max(0,Math.min(1,n));
  const ease=n=>n*n*(3-2*n);
  const ramp=(a,b,n)=>ease(clamp((n-a)/(b-a)));
  const sq=n=>n*n;
  const pulse=(time,start,length)=>{
    const x=(time-start)/length;
    return x<0||x>=1?0:ramp(0,.1,x)*(1-ramp(.22,1,x));
  };

  function surface(w,h){
    const c=document.createElement('canvas');
    c.width=Math.round(w);c.height=Math.round(h);
    return c.getContext('2d');
  }

  // This is a separate, low-resolution fluid field. Flow time runs backwards
  // with distance from the throat. The bright core follows the exhalation,
  // then rolls into increasingly broad folds and evaporates in the trees.
  function breath(small){
    const w=small?203:369,h=small?95:173;
    const g=surface(w,h),pixels=g.createImageData(w,h),d=pixels.data;
    let seed=7830;
    const grid=Float32Array.from({length:65536},()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/2147483648-1;
    });
    function noise(x,y){
      const a=Math.floor(x),b=Math.floor(y);
      const u=ease(x-a),v=ease(y-b);
      const l=a&255,r=(a+1)&255,up=(b&255)<<8,dn=((b+1)&255)<<8;
      return (grid[up+l]*(1-u)+grid[up+r]*u)*(1-v)
             +(grid[dn+l]*(1-u)+grid[dn+r]*u)*v;
    }
    return time=>{
      for(let i=0;i<w;i++){
        const x=i/w,expand=Math.sqrt(x),t=time-x*(2.3+2*x);
        const u=(x*10.4-time*2.35);
        const wind=.7+.29*Math.sin(t*2.94)+.04*Math.sin(t*4.74);
        const width=(.049+expand*.127)*(.71+.33*wind);
        const lift=.105*x+.071*expand*Math.sin(1.15*u+time*.94)+.092*Math.sin(x*5);
        const fade=ramp(0,.025,x)*(1-ramp(.42,.985,x));
        const dissolve=fade*(.68+.37*wind);
        const heat=1-ramp(.04,.44,x);
        for(let j=0;j<h;j++){
          const idx=4*((j+1)*w-1-i),y=(j/h-.52)+lift;
          const band=1-ramp(1.6,2.52,Math.abs(y)/width);
          if(!band){d[idx+3]=0;continue;}
          const v=y*9.7-time*.41;
          const du=1.38*noise(u*.61+25,v*.71)+.37*noise(u*1.7+6,v*1.77+3);
          const dv=.94*noise(u*.8,v*.83+13)+.29*noise(u*2.16+9,v*1.7+19);
          const a=u+du*1.37,b=v+dv*1.74;
          const cloud=noise(a*1.26,b*1.48)+.43*noise(a*2.95,b*2.48)+.13*noise(a*6,b*5.8);
          const fold=y/width+expand*(1.72*dv+1.16*cloud);
          const lace=.63/(1+sq(8*(fold-.32*cloud)))
                    +.71/(1+sq(10*(fold+.74+cloud*.26)))
                    +.65/(1+sq(9*(fold-.77)))+.42/(1+sq(8*(fold-1.23+cloud)));
          const body=1/(1+sq(fold*1.24));
          const light=(lace*.58+body*.37+.24*cloud+.15*heat)*(.58+.42*heat);
          const alpha=band*dissolve*(.82*body+.48*lace+.06)*ramp(0,9,j)*ramp(h,h-9,j);
          d[idx]=4+light*50;d[idx+1]=20+light*159;
          d[idx+2]=98+light*195+55*heat;d[idx+3]=255*alpha;
        }
      }
      g.putImageData(pixels,0,0);
      return g.canvas;
    };
  }

  function scenery(img,w,h){
    const g=surface(w,h),fit=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const sw=img.naturalWidth*fit,sh=img.naturalHeight*fit;
    g.drawImage(img,(w-sw)/2,(h-sh)/2,sw,sh);
    const shade=g.createRadialGradient(w*.68,h*.3,h*.04,w*.62,h*.35,h*1.49);
    shade.addColorStop(0,'#ffecdb18');shade.addColorStop(.31,'#151e373b');
    shade.addColorStop(.74,'#070d2090');shade.addColorStop(1,'#020818ba');
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    return g.canvas;
  }

  function interference(frame,img,forest){
    if(!frame.isConnected)return;
    const plate=forest?.naturalWidth?forest:frame.querySelector('.shot-plate');
    if(!plate?.naturalWidth)return;
    const small=frame.clientWidth<540;
    const w=Math.round(Math.max(540, Math.min(small?720:1152,
      frame.clientWidth*devicePixelRatio))/9)*9,h=w/2.25;
    // The top, bottom and left edges of the glass tear. No canvas is
    // positioned to the right of the frame, even during the biggest jump.
    const extra=Math.round(w*.12),above=Math.round(h*.2);
    const out=surface(w+extra,h*1.5),scene=surface(w,h);
    const woods=scenery(plate,w,h),plume=breath(small);
    out.canvas.className='shot-transmission';
    out.translate(extra,above);
    frame.append(out.canvas);
    const style=getComputedStyle(frame);
    const glass=new Path2D(),bevel=Math.min(h*.14,15*w/Math.max(1,frame.clientWidth));
    glass.moveTo(bevel,0);glass.lineTo(w,0);glass.lineTo(w,h-bevel);
    glass.lineTo(w-bevel,h);glass.lineTo(0,h);glass.lineTo(0,bevel);glass.closePath();

    // Ghost channels only need half-resolution alpha. The primary silhouette
    // is painted at source resolution and already includes individual hairs.
    function echo(color){
      const g=surface(w*.55,w*.55*.75);
      g.drawImage(img,0,0,g.canvas.width,g.canvas.height);
      g.globalCompositeOperation='source-in';g.fillStyle=color;
      g.fillRect(0,0,g.canvas.width,g.canvas.height);
      return g.canvas;
    }
    const red=echo('#eb102e'),blue=echo('#017af8');
    const heat=scene.createRadialGradient(681,257,2,681,257,155);
    heat.addColorStop(0,'#049affc4');heat.addColorStop(.25,'#0060ff86');
    heat.addColorStop(.53,'#0025a044');heat.addColorStop(1,'#00004800');
    const eye=scene.createRadialGradient(731,102,1,731,102,48);
    eye.addColorStop(0,'#e1faff');eye.addColorStop(.12,'#66c2ffb3');
    eye.addColorStop(1,'#004bb000');

    function silhouette(g,shock){
      if(shock>.015){
        g.globalAlpha=.54+.21*shock;
        g.drawImage(red,4+31*shock,1,1448,1086);
        g.drawImage(blue,-4-20*shock,0,1448,1086);
        if(shock>.33){
          g.globalAlpha=sq(shock)*.48;
          g.drawImage(img,-178,21,1448,1086);
        }
        g.globalAlpha=1;
      }
      g.drawImage(img,0,0,1448,1086);
    }

    function project(time,shock,calm){
      out.clearRect(-extra,-above,out.canvas.width,out.canvas.height);
      const x=calm?0:clamp(.5+(parseFloat(style.getPropertyValue('--look-x'))||0))-.5;
      const y=calm?0:clamp(.5+(parseFloat(style.getPropertyValue('--look-y'))||0))-.5;
      scene.drawImage(woods,w*(x*.055-.04),h*(y*.06-.047),w*1.08,h*1.094);
      const breathCycle=Math.sin(time*2.94);
      const cut=calm?1:ramp(2.54,2.65,time);
      const lean=calm?0:Math.sin(time*1.34);
      const lunge=calm?0:pulse(time,2.55,.59)*.23+sq(shock)*.24*cut;
      const size=(.94+.23*cut+.017*lean+lunge)*h/1086;
      const left=w*(.62-.048*x+.008*lean-lunge*.17)-682*size;
      const top=h*(.063-.057*y-.014*breathCycle-lunge*.41);
      // On the largest two jumps the hand and crown cross the glass too.
      // Paint through the same transform, with no background outside it.
      if(top<0){
        out.save();
        out.beginPath();out.rect(0,-above,w,above+1);out.clip();
        out.translate(left,top);out.scale(size,size);
        silhouette(out,shock);
        out.restore();
      }
      scene.save();
      scene.translate(left,top);
      scene.scale(size,size);
      silhouette(scene,shock);
      scene.globalCompositeOperation='lighter';
      scene.globalAlpha=.64+.22*breathCycle;
      scene.fillStyle=heat;scene.fillRect(525,102,312,311);
      scene.globalAlpha=.42+.54*sq(shock);
      scene.fillStyle=eye;scene.fillRect(683,54,96,96);
      scene.globalAlpha=1;scene.globalCompositeOperation='source-over';
      // End of the field lies inside the open jaws, just above the lower
      // teeth. It cannot drift off the mouth during a camera pan or a jump.
      scene.drawImage(plume(time),705-1410,245-.52*661,1410,661);
      scene.restore();
    }

    // One deterministic sequence for all scanline groups. The brightest
    // strips come from the character, dragged clear of the picture.
    const rows=Array.from({length:128},(_,i)=>.5+.34*Math.sin(i*37.27)+.15*Math.sin(i*.27));
    const signal=n=>rows[n&127];
    function tears(time,shock){
      const phase=Math.floor(time*15),fresh=scene.canvas;
      out.save();
      out.globalAlpha=.34+.61*shock;
      for(let i=0;i<42;i++){
        const k=phase+i*11;
        const top=Math.round(h*signal(k));
        const thick=Math.ceil(h*(.002+.024*sq(signal(k+3))));
        const left=signal(k+2)<.36;
        const sx=left?0:Math.round(w*(.34+.29*signal(k+4)));
        const span=Math.round(w*(.04+signal(k+9)*.26));
        const dx=left?-w*(.02+.098*signal(k+8)):w*(signal(k+1)-.5)*.24;
        out.drawImage(fresh,sx,top,span,thick,sx+dx*shock,top,span,thick);
        if(i%4===0){
          out.fillStyle=i%8?'#fb143abc':'#2384ffb5';
          out.fillRect(sx+dx*shock,top-1,span*.7,1);
        }
      }
      // Echoes of the face leak across the title and past the top chamfer.
      // No DOM text is replaced and none of these pixels intercept a tap.
      for(let i=0;i<14;i++){
        const k=i*7+phase;
        const bottom=i%3!==0;
        const destY=h*(bottom?1+signal(k+1)*.27:-.18*signal(k+1));
        const destX=w*(bottom?-.07+.54*signal(k):.42+.32*signal(k));
        const span=w*(.025+signal(k+3)*.214);
        const sy=h*(.04+signal(k+4)*.33);
        const thick=Math.max(1,h*(.003+.035*sq(signal(k+5)))*shock);
        out.globalAlpha=shock*.84;
        out.fillStyle=i%2?'#ff1238':'#006eff';
        out.fillRect(destX-w*.018,destY+1,span*1.18,Math.max(1,thick*.58));
        out.drawImage(fresh,w*.47,sy,span,thick,destX,destY,span,thick);
      }
      out.restore();
    }

    function scan(time,shock,calm){
      const sync=calm?1:ramp(1.83,2.4,time);
      out.save();out.clip(glass);
      if(sync===1){
        out.drawImage(scene.canvas,0,0);
        if(!frame.classList.contains('interference'))frame.classList.add('interference');
      }
      if(shock>.01||sync<1){
        const phase=Math.floor(time*18),head=(time*1.27)%1;
        for(let band=0;band<64;band++){
          const top=Math.round(h*band/64),thick=Math.round(h*(band+1)/64)-top;
          if(sync<1){
            out.globalAlpha=ramp(0,.32,sync-.68*signal(band));
            if(!out.globalAlpha)continue;
          }
          const moment=signal(phase+band);
          const near=1/(1+sq((band/64-head)*10));
          const pull=(signal(phase+Math.floor(band/5))-.5)*near;
          const dx=Math.round(w*shock*((moment-.5)*.022+pull*.35));
          out.drawImage(scene.canvas,0,top,w,thick,dx,top,w,thick);
          if(Math.abs(dx)>5&&moment>.52){
            const sx=Math.round(w*(.61+pull*.5));
            out.drawImage(scene.canvas,sx,top,1,thick,sx,top,dx*1.54,thick);
          }
        }
      }
      out.restore();
      if(shock>.09)tears(time,shock);
    }

    let start=null,last=0,visible=true;
    const visibility=window.IntersectionObserver&&new IntersectionObserver(entries=>{
      visible=entries.some(e=>e.isIntersecting);
    });
    visibility?.observe(frame);
    function update(now){
      if(!frame.isConnected){visibility?.disconnect();return;}
      if(document.hidden||!visible||!frame.getClientRects().length){
        setTimeout(()=>requestAnimationFrame(update),300);return;
      }
      if(start===null)start=now;
      else if(now-last>750)start+=now-last;
      const calm=reduce.matches;
      const t=calm?4.6:(now-start)/1000;
      if(!calm&&last&&now-last<1000/(small?20:30)-.5){
        requestAnimationFrame(update);return;
      }
      last=now;
      if(t>=1.83){
        const loop=t%13.4;
        const shock=calm?0:Math.max(
          pulse(t,1.86,.64)*.68,pulse(t,2.52,.62),
          pulse(loop,5.08,.65),pulse(loop,8.85,.54)*.6,
          pulse(loop,9.43,.68)*.83,pulse(loop,12.67,.43)*.49
        );
        project(t,shock,calm);
        scan(t,shock,calm);
      }
      if(!calm)requestAnimationFrame(update);
      else visibility?.disconnect();
    }
    requestAnimationFrame(update);
  }
  window.PPKExposures={interference};
})();

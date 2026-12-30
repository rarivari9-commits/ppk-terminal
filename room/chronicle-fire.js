// A short curtain between the archive and the original interactive binding.
// The page underneath is swapped only when every pixel is opaque.
(() => {
  'use strict';
  function kindle(host,signal) {
    const canvas=document.createElement('canvas');
    const g=canvas.getContext('2d',{alpha:true});
    if(!g)return;
    canvas.className='ppk-curtain';
    canvas.setAttribute('aria-hidden','true');
    const aspect=innerWidth/Math.max(1,innerHeight);
    const w=canvas.width=Math.max(150,Math.min(624,Math.round(Math.sqrt(184000*aspect))));
    const h=canvas.height=Math.max(110,Math.min(610,Math.round(w/aspect)));
    const img=g.createImageData(w,h),pixels=new Uint32Array(img.data.buffer);
    // Periodic value noise. Advection carries the smaller eddies faster than the base.
    let seed=942829;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
    const field=Float32Array.from({length:65536},()=>random()-.5);
    function noise(x,y){
      const a=x|0,b=y|0;
      let u=x-a,v=y-b;u*=u*(3-2*u);v*=v*(3-2*v);
      const k=(b&255)<<8,l=((b+1)&255)<<8,i=a&255,j=(a+1)&255;
      return (field[k+i]*(1-u)+field[k+j]*u)*(1-v)+(field[l+i]*(1-u)+field[l+j]*u)*v;
    }
    const ramp=[[0,37,2,7,0],[.09,108,5,9,92],[.19,148,15,7,216],[.24,207,36,6,255],
      [.34,246,61,6,255],[.43,255,109,8,255],[.6,255,183,35,255],[.81,255,223,105,255],[1,255,247,189,255]];
    const colors=new Uint32Array(512);
    for(let i=0,k=1;i<512;i++){
      const q=i/511;
      while(q>ramp[k][0])k++;
      const a=ramp[k-1],b=ramp[k],u=(q-a[0])/(b[0]-a[0]);
      for(let j=0;j<4;j++)colors[i]|=Math.round(a[j+1]*(1-u)+b[j+1]*u)<<(8*j);
    }
    const sparks=Array.from({length:112},()=>[random(),random(),random(),random()]);
    const clamp=n=>Math.min(1,Math.max(0,n));
    const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
    let start,raf,last=-1,covered=false;
    host.classList.add('ppk-igniting');
    host.append(canvas);
    function finish(){
      cancelAnimationFrame(raf);
      host.classList.remove('ppk-igniting','ppk-burning');canvas.remove();
    }
    signal.addEventListener('abort',finish,{once:true});
    function render(t){
      if(signal.aborted)return;
      start??=t;
      const p=(t-start)/1560;
      if(p>=1&&covered){finish();return}
      raf=requestAnimationFrame(render);
      if(t-last<24)return;
      last=t;
      const peak=p>=.46&&!covered;
      const m=peak?.47:p,flight=m*6.4;
      const rise=-.49+1.97*smooth(m/.49),fall=-.51+2.01*smooth((m-.45)/.55);
      const heat=smooth(m/.14)*(1-smooth((m-.88)/.12));
      const minFire=.25*smooth((m-.385)/.07)*(1-smooth((m-.50)/.08));
      const span=Math.min(11,Math.max(4.5,aspect*5.8)),dx=span/w;
      for(let y=0,k=0;y<h;y++){
        const up=1-y/h,sy=16+up*2.35-flight,sy2=39+up*4.8-flight*2.2;
        for(let x=0;x<w;x++,k++){
          const sx=12+x*dx;
          const tide=noise(sx*.86,sy*.68);
          const twist=noise(sx*2.1+tide,sy2);
          const f=sx+.65*tide+.24*twist;
          const flick=noise(f*5.3,sy2*2.3)+.46*noise(f*10,sy*8.6);
          const plume=.57*tide+.25*twist+.135*flick;
          const height=rise-up+plume-.25*Math.abs(x/w-.5);
          const tail=up-fall+.48*twist+.25*tide+.145*flick;
          const d=Math.min(height,tail);
          const intensity=Math.min(.99,.52+1.19*plume+.22*twist+.16*flick+.13*(1-up));
          const value=Math.max(minFire,Math.min(intensity,.11+d*2.65))*heat;
          pixels[k]=value>0?colors[Math.min(511,(value*512)|0)]:0;
        }
      }
      g.putImageData(img,0,0);
      g.save();g.globalCompositeOperation='lighter';
      for(const [a,b,c,d] of sparks){
        const life=(b+m*(1.15+c))%1,x=w*a+Math.sin(d*28+m*9)*7,y=h*(1.04-life);
        g.globalAlpha=heat*clamp((rise+.5-life)*2)*clamp((life-fall+.2)*3)*(1-life*.78);
        g.fillStyle=c>.56?'#ffbf57':'#ff5316';g.beginPath();g.ellipse(x,y,.38+d*.51,1.3+c*2.4,.4-b,0,2*Math.PI);g.fill();
      }
      g.restore();
      if(peak){
        covered=true;
        host.classList.add('ppk-burning');host.classList.remove('ppk-igniting');
      }
    }
    raf=requestAnimationFrame(render);
  }
  window.PPKChronicleFire=kindle;
})();

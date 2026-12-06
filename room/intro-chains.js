/* Hanging shop chains, drawn in the original 2048 × 987 artwork coordinates. */
(() => {
  'use strict';
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  const smooth = x => { const f = clamp(x, 0, 1); return f * f * (3 - 2 * f); };
  const specs = [
    {name:'left',  left:319, width:305, depth:-35, chains:[[452,482,9],[494,405,-8]]},
    {name:'right', left:1380,width:302, depth:-32, chains:[[1504,334,5],[1536,404,12],[1559,478,13]]}
  ];
  const step = 8.25, levels = 20;
  // Each sprite has a real aperture. The edge-on link has a narrow, open eye
  // and leans against the broader link, so the pair reads as interlocked steel.
  function makeLink(face, light) {
    const c=document.createElement('canvas'); c.width=32; c.height=48;
    const g=c.getContext('2d'); g.scale(2,2); g.translate(8,12);
    g.lineJoin='round'; g.lineCap='round';
    const r=face?1.20:2.60, stem=face?4.3:3.75, lean=face?.71:-.26;
    g.transform(1,0,lean*.10,1,0,0);
    const loop=new Path2D();
    loop.moveTo(-r,-stem);loop.bezierCurveTo(-r,-stem-r*.73,-r*.52,-stem-r,0,-stem-r);
    loop.bezierCurveTo(r*.72,-stem-r,r,-stem-r*.62,r,-stem);loop.lineTo(r,stem);
    loop.bezierCurveTo(r,stem+r*.78,r*.53,stem+r,0,stem+r);
    loop.bezierCurveTo(-r*.74,stem+r,-r,stem+r*.54,-r,stem);loop.closePath();
    const tone=(a,b)=>Math.round(a+(b-a)*light);
    const color=(a,b)=>'rgb('+a.map((v,i)=>tone(v,b[i])).join(',')+')';
    g.strokeStyle=color([25,23,26],[105,86,76]);g.lineWidth=face?2.45:2.8;g.stroke(loop);
    g.strokeStyle=color([59,55,59],[217,199,181]);g.lineWidth=face?1.40:1.87;g.stroke(loop);
    g.beginPath(); g.moveTo(-r*.65,-stem-r*.83);g.quadraticCurveTo(r,-stem-r*1.1,r,-stem);
    g.lineTo(r,stem*.75);g.strokeStyle=color([89,83,84],[255,246,220]);g.lineWidth=face?.72:1.05;g.stroke();
    g.beginPath();g.moveTo(-r,stem*.22);g.lineTo(-r,stem);g.quadraticCurveTo(-r,stem+r*.9,-.2,stem+r);
    g.strokeStyle=color([38,35,39],[158,135,125]);g.lineWidth=.83;g.stroke();
    return c;
  }
  function mount(composite, stage, windows) {
    const viewport=stage.closest('.intro-art-viewport') || stage;
    const atlas=[0,1].map(face=>Array.from({length:levels},(_,i)=>makeLink(face,i/(levels-1))));
    let reduced=false, lastTime=-1, previous=null, dead=false;
    const groups=specs.map(spec=>{
      const canvas=document.createElement('canvas');canvas.width=spec.width;canvas.height=510;
      canvas.className='intro-depth-plane';canvas.dataset.introLayer='chain-'+spec.name;
      Object.assign(canvas.style,{left:spec.left+'px',top:'0',width:spec.width+'px',height:'510px',pointerEvents:'none'});
      composite.append(canvas);
      return {...spec,canvas,ctx:canvas.getContext('2d'),camera:0,inkKey:null,
        ropes:spec.chains.map(([anchor,length,rake])=>({anchor,length,rake,a:0,va:0,b:0,vb:0,seed:(anchor%29)*.43}))};
    });
    // For a given distance below the mounting point, two damped bending modes
    // give the lower links a delayed response while the top link stays fixed.
    function offset(rope,u) {
      return rope.rake*u + rope.length*(rope.a*u*u + rope.b*Math.sin(Math.PI*u)*u);
    }
    function velocityStep(r, dt) {
      r.va+=(-22*r.a-3.2*r.va)*dt; r.a+=r.va*dt;
      r.vb+=(-54*r.b-5.1*r.vb)*dt; r.b+=r.vb*dt;
      for(const [position,velocity,limit] of [['a','va',.195],['b','vb',.107]]){
        if(Math.abs(r[position])>limit){r[position]=Math.sign(r[position])*limit;r[velocity]*=-.14;}
        if(Math.abs(r[position])+Math.abs(r[velocity])<.0001){r[position]=r[velocity]=0;}
      }
    }
    const rays=windows.filter(([x])=>x>1024).map(([x,y,w,endX,endY])=>{
      const length=Math.hypot(endX-x,endY-y);
      return {x,y,w,ux:(endX-x)/length,uy:(endY-y)/length};
    });
    // Sample the same hall-space windows that draw the visible shafts. Each
    // has a soft oblique shaft and a small amount of diffuse light at its mouth.
    function lightAt(right,x,y,tangent,turn,seed) {
      if(!right)return .018+.020*(1+Math.sin(seed+y*.09))+.035*clamp(tangent,0,1);
      let exposure=0;
      for(const ray of rays){
        const dx=x-ray.x,dy=y-ray.y,along=dx*ray.ux+dy*ray.uy;
        const across=dx*ray.uy-dy*ray.ux;
        const spread=ray.w*(1.08+.0017*clamp(along,0,380));
        const shaft=smooth((along+76)/112)*Math.exp(-.72*(across/spread)**2);
        const bounce=.66*Math.exp(-(dx*dx+dy*dy)/(ray.w*ray.w*6.5));
        exposure=Math.max(exposure,shaft+bounce*(1-shaft));
      }
      const reflection=.78+.17*Math.sin(seed+y*.11+(turn?1.7:0)+tangent*4.6)+.16*tangent;
      return clamp(.045+.95*exposure*reflection,0,1);
    }
    function paint(group,p) {
      const g=group.ctx;
      g.clearRect(0,0,group.width,510);
      for(const r of group.ropes){
        const count=Math.floor(r.length/step);
        let x=r.anchor,y=-2.5;
        for(let i=0;i<count;i++){
          const u0=i/count,u1=(i+1)/count;
          const slope=(offset(r,u1)-offset(r,u0))/step;
          const a=Math.atan(slope);
          const nx=x+step*Math.sin(a),ny=y+step*Math.cos(a);
          const cx=(x+nx)/2,cy=(y+ny)/2,turn=i%2;
          const hallX=1024+(cx+group.camera-p.x*5-1024)/1.022;
          const hallY=493.5+(cy-p.y*2.4-493.5)/1.022;
          const lit=lightAt(group.name==='right',hallX,hallY,a,turn,r.seed);
          const sprite=atlas[turn][Math.round(lit*(levels-1))];
          g.setTransform(Math.cos(a),-Math.sin(a),Math.sin(a),Math.cos(a),cx-group.left,cy);
          g.drawImage(sprite,-8,-12,16,24);
          x=nx;y=ny;
        }
      }
      g.resetTransform();
    }
    function render(p){
      if(dead)return;
      const dt=lastTime<0?0:clamp(p.t-lastTime,0,.045);
      lastTime=p.t;reduced=!!p.reduced;
      for(const group of groups){
        group.camera=(reduced?0:p.x)*group.depth;
        const transform='translate3d('+group.camera.toFixed(2)+'px,0,0)';
        if(group.canvas.style.transform!==transform)group.canvas.style.transform=transform;
        let moving=false;
        for(const r of group.ropes){
          if(reduced){r.a=r.va=r.b=r.vb=0;}
          else if(r.a||r.va||r.b||r.vb){velocityStep(r,dt);moving=true;}
        }
        const lightX=group.name==='right' && !reduced ? Math.round(group.camera*2):0;
        const lightY=group.name==='right' && !reduced ? Math.round(p.y*2):0;
        const inkKey=moving?null:lightX+','+lightY;
        if(inkKey===null||group.inkKey!==inkKey){paint(group,reduced?{x:0,y:0}:p);group.inkKey=inkKey;}
      }
    }
    function move(event){
      if(reduced || dead || event.isPrimary===false)return;
      const rect=stage.getBoundingClientRect();if(!rect.width||!rect.height)return;
      const point={x:(event.clientX-rect.left)*2048/rect.width,y:(event.clientY-rect.top)*987/rect.height,id:event.pointerId,t:event.timeStamp};
      const from=previous;previous=point;if(!from||from.id!==point.id||point.t-from.t>180)return;
      const dx=point.x-from.x,dy=point.y-from.y;
      if(Math.abs(dx)<.3||Math.abs(dx)>650||point.y < -16 || point.y>600)return;
      const rightward=dx>0;
      for(const group of groups){
        for(const r of group.ropes){
          const screenX=y=>r.anchor+group.camera+offset(r,clamp(y/r.length,0,1));
          const start=from.x-screenX(from.y),end=point.x-screenX(point.y);
          const separation=Math.min(Math.abs(start),Math.abs(end));
          if(start*end>0 && separation>10)continue;
          const fraction=clamp(start/(start-end||1),0,1);
          const h=from.y+dy*fraction;
          if(h<9||h>r.length+4)continue;
          const contact=start*end<=0?1:1-separation/10;
          const elapsed=clamp(point.t-from.t,8,55);
          const strength=Math.min(1,Math.abs(dx)/elapsed*.42)*Math.min(1,Math.abs(dx)/14)*contact;
          const u=clamp(h/r.length,0,1), impulse=(rightward?1:-1)*strength;
          r.va=clamp(r.va+impulse*(.32+.81*u),-1.5,1.5);
          r.vb=clamp(r.vb+impulse*(.56-.8*u),-.67,.67);
        }
      }
    }
    const reset=()=>{previous=null;};
    viewport.addEventListener('pointermove',move,{passive:true});
    viewport.addEventListener('pointerleave',reset);viewport.addEventListener('pointercancel',reset);
    return {render,destroy(){
      dead=true;viewport.removeEventListener('pointermove',move);viewport.removeEventListener('pointerleave',reset);
      viewport.removeEventListener('pointercancel',reset);groups.forEach(({canvas})=>canvas.remove());
    }};
  }
  window.PPKIntroChains={mount};
})();

// Viadeyl's three phosphor spheres, adapted from the PPK terminal node
// cfa775a7b3e0f6a6. The point-lit sprites are baked once, then composited.
window.drawViadeyl = window.drawPPKBoot = (() => {
  let sprites;
  function bakeOrb(phase) {
    const tile=document.createElement('canvas');
    tile.width=tile.height=36;
    const c=tile.getContext('2d');
    const radius=15.5;
    const lightX=.17*Math.sin(.21*phase)-.4;
    for(let y=-radius;y<=radius;y+=1.5) {
      for(let x=-radius;x<=radius;x+=1.5) {
        const u=x/radius, v=y/radius, depth=1-u*u-v*v;
        if(depth<=0)continue;
        const z=Math.sqrt(depth);
        const diffuse=Math.max(0,u*lightX-v*.56+z*.77);
        const specular=Math.pow(Math.max(0,-.26*u-.36*v+.9*z),23);
        const stipple=Math.sin(18*(u*Math.cos(.4*phase)+z*Math.sin(.4*phase)))*Math.sin(15*v-.14*phase);
        const checker=(Math.floor(x/1.5)+Math.floor(y/1.5))&1;
        const value=Math.max(.06,Math.min(1,.1+.48*diffuse+.43*specular+(stipple>.15?.065:-.065)+(checker?-.045:.045)));
        c.fillStyle='rgba('+Math.round(99+113*value)+','+Math.round(156+95*value)+','+Math.round(116+106*value)+','+(.20+.78*value)+')';
        c.fillRect(Math.round(18+x),Math.round(18+y),1,1);
      }
    }
    return tile;
  }
  return function drawViadeyl(ctx,seconds,width,height,{transparent=false,zoom=1}={}) {
    if(!sprites)sprites=Array.from({length:12},(_,i)=>bakeOrb(i*.67));
    ctx.save();
    if(transparent) {
      ctx.clearRect(0,0,width,height);
    } else {
      ctx.fillStyle='#071911';ctx.fillRect(0,0,width,height);
    }
    const scale=zoom*Math.min(width/178,height/120);
    ctx.translate(width/2,height/2);ctx.scale(scale,scale);
    const glow=ctx.createRadialGradient(0,0,3,0,0,65);
    glow.addColorStop(0,'rgba(90,173,109,.14)');glow.addColorStop(1,'rgba(77,153,104,0)');
    ctx.fillStyle=glow;ctx.fillRect(-90,-65,180,130);
    const phase=seconds*.9, orbit=30;
    const points=[0,1,2].map(i=>{
      const angle=phase+i*2*Math.PI/3, z=Math.sin(angle);
      return {x:Math.cos(angle)*orbit,y:z*orbit*.32+8*Math.sin(2*angle+.17*seconds),z,r:11.5+2.1*(z+1),i};
    });
    ctx.strokeStyle='rgba(115,169,133,.20)';ctx.lineWidth=.65;
    ctx.beginPath();ctx.ellipse(0,0,orbit+7,.38*orbit,.15,0,2*Math.PI);ctx.stroke();
    ctx.strokeStyle='rgba(151,218,167,.58)';ctx.lineWidth=.82;
    ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
    for(let i=1;i<3;i++)ctx.lineTo(points[i].x,points[i].y);
    ctx.closePath();ctx.stroke();
    points.sort((a,b)=>a.z-b.z);
    ctx.imageSmoothingEnabled=false;
    for(const p of points){
      const side=p.r*36/15.5;
      ctx.globalAlpha=1;
      ctx.fillStyle='#0c2016';ctx.beginPath();ctx.arc(p.x,p.y,p.r*.95,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=.8+.1*(p.z+1);
      ctx.drawImage(sprites[(p.i*4+Math.floor(seconds*2))%sprites.length],p.x-side/2,p.y-side/2,side,side);
    }
    ctx.restore();
  };
})();

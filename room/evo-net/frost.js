// The glass stays fixed against the moving valley. Only the contact marks are
// transparent: the real riders, snowfall and parallax remain behind the pane.
(() => {
  'use strict';
  const W=1260,H=560;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function surface(w=W,h=H){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c.getContext('2d');
  }

  // Opposable spur, four long claws and separate contact pads. Broken arcs
  // between the pads keep the print from looking like a flat silhouette.
  const paw=[
    'M562 246Q538 226 533 186Q547 211 582 219L599 237Q579 233 562 246Z',
    'M571 257Q578 227 606 243Q626 258 635 281Q622 300 608 305Q572 283 571 257Z',
    'M618 314Q626 291 643 289Q676 314 718 328L751 371Q714 405 683 377Z',
    'M672 100Q653 68 672 28Q675 53 701 82L710 104Q691 90 672 100Z',
    'M673 117Q685 89 712 114Q728 142 725 175L694 183Q676 162 673 117Z',
    'M699 193L726 183Q731 208 758 242Q746 267 721 256Z',
    'M812 71Q810 42 840 7Q830 43 844 82Q832 69 812 71Z',
    'M809 83Q827 70 844 90Q856 108 844 157L807 154Z',
    'M806 164L842 169Q834 203 841 235Q825 256 804 234Z',
    'M941 105Q950 63 997 48Q974 65 972 115Q956 96 941 105Z',
    'M937 115Q954 107 972 127Q974 159 944 193L914 180Z',
    'M909 189L940 205L911 265Q885 278 875 252Z',
    'M1045 184Q1064 155 1109 159Q1082 167 1063 208Q1064 193 1045 184Z',
    'M1032 193Q1057 188 1058 214Q1047 240 1021 254L995 235Z',
    'M989 243L1011 262Q967 302 956 324Q930 320 925 300Z',
    'M710 283Q751 250 788 271Q825 249 858 275Q892 271 920 302Q914 333 891 359Q811 312 759 344Z',
    'M707 406Q704 396 756 371Q777 384 789 425Q801 472 781 478Q741 475 707 406Z',
    'M777 355Q836 324 898 373L933 327Q945 369 913 416Q895 454 849 477Q810 486 798 428Q794 388 777 355Z'
  ];
  function* stamp(rnd){
    const g=surface();
    g.fillStyle='#061421';
    paw.forEach(d=>g.fill(new Path2D(d)));
    // Water pools just under the edges of the palm, trailing down the glass.
    for(const [x,y,length] of [[592,283,45],[717,235,41],[746,445,69],[856,452,94],[899,419,36],[956,316,68],[1021,245,30],[838,147,38]]){
      const offset=9*rnd()-5;
      g.beginPath();g.moveTo(x-3,y);g.quadraticCurveTo(x,y+15,x+offset-1,y+length);
      g.lineTo(x+offset+1,y+length);g.quadraticCurveTo(x+1,y+9,x+5,y);g.fill();
      g.beginPath();g.ellipse(x+offset,y+length,2.1,4,0,0,7);g.fill();
    }
    yield;
    const ink=g.getImageData(510,0,610,H),a=ink.data,out=g.createImageData(610,H);
    // Ragged edges and tiny granular islands of unthawed frost.
    for(let y=5;y<H-6;y++){
      if(y%100===0)yield;
      const row=Math.sin(y*.3)*1.5+Math.cos(y*.11)*2;
      for(let x=6;x<604;x++){
        const i=(y*610+x)*4;
        const s=i+4*(Math.round(row+3*rnd()-1.5)+610*Math.round(2*Math.sin(x*.17)+4*rnd()-2));
        if(!a[s+3])continue;
        out.data[i+1]=12;out.data[i+2]=25;
        out.data[i+3]=a[s+3]*(1-.65*(rnd()>.93?rnd():0));
      }
    }
    g.putImageData(out,510,0);
    return g.canvas;
  }
  // Blue shade, bright facets and progressively finer ice needles follow
  // each bent spine. All geometry is baked once, never redrawn on pointermove.
  function* crystals(g,rnd){
    function frond(x,y,angle,length,bend,level){
      const n=level?Math.ceil(length/7):1;
      const d=length/n,branches=[],line=new Path2D();
      line.moveTo(x,y);
      for(let i=0;i<n;i++){
        angle+=bend/n+(rnd()-.5)*.11;
        x+=Math.cos(angle)*d;y+=Math.sin(angle)*d;
        line.lineTo(x,y);
        if(!level||i===n-1)continue;
        for(const side of [-1,1]){
          const size=(n-i)*d*(.09+.31*rnd());
          if(size<3)continue;
          branches.push([x,y,angle+side*(.42+.37*rnd()),size,-side*(.13+rnd()*.41),level-1]);
        }
      }
      g.strokeStyle='rgba(20,65,99,.24)';g.lineWidth=.9+length*.021;
      g.stroke(line);g.translate(-.65,-1);
      g.strokeStyle='rgba(239,254,255,'+(.28+rnd()*.57)+')';g.lineWidth=.72+length*.014;
      g.stroke(line);g.translate(.65,1);
      branches.forEach(b=>frond(...b));
    }
    for(let i=0;i<56;i++){
      if(i%5===0)yield;
      const vertical=i%3===0,side=rnd()<.5;
      const x=vertical?(side?0:W):rnd()*W,y=vertical?rnd()*H:(side?0:H);
      const dir=vertical?(side?0:Math.PI):(side?1:-1)*Math.PI/2;
      frond(x,y,dir+(rnd()-.5)*2,26+Math.pow(rnd(),2)*146,(rnd()-.5)*1.5,2);
    }
    for(const [x,y,dir,l,b] of [[-5,476,-.24,284,-.83],[39,539,-.86,183,-.67],[300,-6,1.37,203,-.82],[1140,574,-1.62,227,.84],[1254,31,2.79,230,-.55],[442,567,-1.06,161,.61]]){
      yield;frond(x,y,dir,l,b,2);
    }
  }
  function* haze(g,rnd){
    const gradient=g.createLinearGradient(0,0,0,H);
    ['#6782a2eb','#c4dcedb0','#d3e2ef8b','#c1d9e8b0','#698db5d3'].forEach((color,i)=>gradient.addColorStop(i/4,color));
    g.fillStyle=gradient;g.fillRect(0,0,W,H);
    for(const scale of [64,23,6,2]){
      if(scale===2)yield;
      const texture=surface(Math.ceil(W/scale),Math.ceil(H/scale)),c=texture.canvas;
      const pixels=texture.createImageData(c.width,c.height);
      for(let i=0;i<pixels.data.length;i+=4){
        const light=rnd()>.44;
        pixels.data[i]=light?240:30;pixels.data[i+1]=light?253:70;pixels.data[i+2]=light?255:113;
        pixels.data[i+3]=rnd()*(scale>20?32:22);
      }
      texture.putImageData(pixels,0,0);g.drawImage(c,0,0,W,H);
    }
    yield;
    const shade=g.createRadialGradient(710,254,144,700,269,725);
    shade.addColorStop(0,"#ecfaff15");shade.addColorStop(1,"#122e4b7f");
    g.fillStyle=shade;g.fillRect(0,0,W,H);
    for(let i=0;i<3100;i++){
      const x=rnd()*W,y=rnd()*H,size=.3+Math.pow(rnd(),4)*2;
      g.fillStyle=i%4?'#eeffff91':'#2257856a';
      g.fillRect(x,y,size,size*(.2+2*rnd()));
    }
  }
  function melt(g,mask){
    function transfer(opacity,blur,dy,mode='source-over'){
      g.globalCompositeOperation=mode;g.globalAlpha=opacity;
      g.filter=blur?'blur('+blur+'px)':'none';g.drawImage(mask,0,dy);
    }
    transfer(.54,9,-2);transfer(.34,2,2);
    // Frost disappears unevenly under the warm pads. Do not copy the plate.
    transfer(.5,6,0,'destination-out');
    transfer(.72,1.6,0,'destination-out');
    transfer(.83,0,0,'destination-out');
    // A residue of condensed water catches the underside of each pad.
    transfer(.25,0,1.8);
    g.globalCompositeOperation='source-over';g.globalAlpha=1;
  }
  function streaks(g,rnd){
    // A tile repeated twice, so each sideways gust can loop without a seam.
    const tile=surface(630,896);
    tile.lineCap='round';
    for(let i=0;i<1200;i++){
      const x=rnd()*630,y=rnd()*896,s=Math.pow(rnd(),4)*3+.5;
      tile.strokeStyle=i%6?'#f7ffff':'#779bb4';
      tile.globalAlpha=.16+rnd()*.68;tile.lineWidth=s;
      tile.beginPath();tile.moveTo(x,y);tile.lineTo(x-6*s,y+s*(.6+rnd()*1.5));tile.stroke();
    }
    for(let i=0;i<3;i++)g.drawImage(tile.canvas,i*630,-i*112);
  }
  window.PPKFrost=frame=>{
    if(reduce.matches||!window.Path2D)return;
    const pane=document.createElement('div');
    pane.className='frost-pane';frame.append(pane);
    // Divide the work over the quiet opening shot. A removed frame cancels
    // pending work. CSS owns the clock and starts only after the plate decodes.
    let seed=80733;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

    function put(canvas,name){
      canvas.className='frost-'+name;pane.append(canvas);
      if(name!=='window')canvas.addEventListener('animationend',e=>{
        if(e.animationName!=='frost-wind')canvas.remove();
      });
    }
    function* prepare(){
      const snow=surface(1890,672);
      if(!snow){pane.remove();return;}
      streaks(snow,rnd);put(snow.canvas,'squall');yield;
      const ice=surface();
      yield* haze(ice,rnd);
      yield* crystals(ice,rnd);
      const mask=yield* stamp(rnd);
      put(mask,'shadow');yield;
      const seal=surface();
      seal.drawImage(ice.canvas,0,0);
      melt(ice,mask);
      put(ice.canvas,'window');put(seal.canvas,'seal');
      pane.classList.add('frost-ready');
    }
    const tasks=prepare();
    function build(){
      if(!pane.isConnected||reduce.matches){pane.remove();return;}
      const deadline=performance.now()+5;
      do{
        if(tasks.next().done)return;
      }while(performance.now()<deadline);
      requestAnimationFrame(build);
    }
    requestAnimationFrame(build);
  };
})();

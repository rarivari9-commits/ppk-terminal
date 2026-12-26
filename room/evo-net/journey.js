// Two in-camera transitions. Each reveal cuts on an object crossing the
// lens. No timer changes page state or survives a change of scenario.
(() => {
  'use strict';
  function dust(plane,layer){
    const sheet=layer(plane,'dust','canvas');
    sheet.width=1440;sheet.height=640;
    const g=sheet.getContext('2d');
    if(!g)return;
    for(let i=0;i<111;i++){
      const x=Math.random()*1440,y=Math.random()*635,r=.45+1.4*Math.random();
      const p=g.createRadialGradient(x,y,0,x,y,r*3.1);
      p.addColorStop(0,'#fff6dc');p.addColorStop(.28,'#fff4d47c');p.addColorStop(1,'#ffa16700');
      g.globalAlpha=.12+.62*Math.random();
      g.fillStyle=p;g.fillRect(x-9,y-9,18,18);
    }
  }

  function departure({frame,stage,src,chosen,layer,picture,extra}){
    layer(stage,'skylight');
    const wide=layer(frame,'outpost');
    const feet=layer(wide,'mark');
    const full=picture(feet,extra('selena'),'traveller');
    picture(feet,extra('selena'),'mirror');
    if(!chosen)return;
    const close=layer(frame,'close');
    const space=layer(close,'passage');
    picture(space,src);
    layer(space,'sunshaft');
    const head=layer(close,'profile');
    const portrait=picture(head,extra('portrait'),'face');
    layer(head,'reader');
    const gate=layer(frame,'stanchion');
    layer(gate,'lintel');
    return calm=>{
      if(!portrait.naturalWidth)return;
      if(!calm)dust(close,layer);
      frame.classList.add('boarding');
      if(!full.naturalWidth)frame.classList.add('arrived');
    };
  }

  // Wiper and reveal use the same pivot below the windscreen. The polygon
  // is the intersection of the rotating rubber edge with y = 0 and y = 1.
  function sweep(road,arm){
    const edge=[],turn=[],pivotX=.535,pivotY=1.53;
    for(let n=0;n<=96;n++){
      const angle=-79+158*n/96,k=Math.tan(angle*Math.PI/180)/2.25;
      const up=100*(pivotX+k*pivotY),down=100*(pivotX+k*(pivotY-1));
      edge.push({clipPath:'polygon(0 0,'+up+'% 0,'+down+'% 100%,0 100%)'});
      turn.push({transform:'rotate('+angle+'deg)'});
    }
    const cut={duration:1380,delay:2600,easing:'cubic-bezier(.44,.07,.29,.94)',fill:'both'};
    road.animate(edge,cut);
    arm.animate(turn,cut);
    arm.animate(turn.slice().reverse(),{...cut,delay:4180,duration:1260,fill:'forwards'});
  }

  function convoy({frame,stage,chosen,layer,picture,extra}){
    layer(stage,'mist');
    if(!chosen)return;
    const road=layer(frame,'windshield');
    const view=layer(road,'outside');
    const track=layer(view,'track');
    const highway=picture(track,extra('highway'));
    layer(track,'tail port');layer(track,'tail starboard');
    layer(track,'spray');
    layer(view,'wake');
    const glass=layer(road,'rime');
    picture(glass,extra('hoarfrost'));
    const arm=layer(frame,'blade');
    layer(arm,'rubber');layer(arm,'strut');
    return calm=>{
      if(!highway.naturalWidth)return;
      if(!calm&&road.animate)sweep(road,arm);
      frame.classList.add('convoy');
    };
  }
  window.PPKJourney={prepare:scene=>scene.id==='courier'?departure(scene):convoy(scene)};
})();

// Timings in seconds. Use the same light response in 3D and on baked plates.
window.PPK_ROOM_LIGHT=(()=>{
  const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const duration=(bulb,on)=>bulb ? (on ? .35 : .50) : (on ? .69 : .56);
  function rise(progress,bulb,on){
    // The contact closes first. A cooling filament loses most of its
    // brightness quickly. A wick catches, briefly flares, then settles.
    const delay=bulb ? .13 : on ? .14 : .05;
    const t=Math.max(0,(progress-delay)/(1-delay));
    if(bulb)return on?smooth(t*1.25)*(.88+.12*smooth(t)):1-(1-smooth(t))**4;
    return on ? .84*smooth(t*1.38)+.16*smooth(t) : .78*smooth(t*1.58)+.22*smooth(t);
  }
  // Independent drafts bend each flame. Phase modulation keeps its
  // reflection and the light on neighbouring objects in sync.
  function draft(time,i){
    const phase=i*4.03;
    const drift=Math.sin(1.7*time+phase)+.44*Math.sin(3.19*time+phase*.6);
    return .39*drift+.33*Math.sin(time*8.15+phase+drift)
      +.22*Math.sin(time*13.7-phase+drift*.55)+.085*Math.cos(time*21.48+phase);
  }
  return {duration,rise,draft};
})();

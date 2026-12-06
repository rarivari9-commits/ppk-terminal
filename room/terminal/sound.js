// The loop and cues are field recordings from SOUND-CREDITS.txt, sampled at 32 kHz.
(() => {
  'use strict';
  const file = 'sfx-terminal.mp3';
  const accents = {
    boot:    [12.56, .44, .24],
    key:     [13.09, .21, .19],
    confirm: [13.39, .16, .21],
    error:   [13.72, .26, .17]
  };
  const clipVolume = v => Number.isFinite(v) ? Math.max(0,Math.min(1,v)) : .8;

  function mount(options={}) {
    const events = new AbortController();
    const bind = (el,type,fn) => el.addEventListener(type,fn,{capture:true,signal:events.signal});
    const born = performance.now();
    let enabled = options.enabled !== false, volume = clipVolume(options.volume);
    let ctx, master, recording, loading, bed, resuming = false, pageAway = false;
    let closed = false, booted = false, repeat = false, lastKey = -Infinity, lastReply = -Infinity;
    let pending = null;
    const voices = new Set();
    const audible = () => !closed && enabled && volume>0 && !document.hidden && !pageAway;

    function voice(level) {
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer=recording; gain.gain.value=level;
      source.connect(gain).connect(master);
      voices.add(source);
      source.onended = () => {
        voices.delete(source);
        source.disconnect(); gain.disconnect();
      };
      return {source,gain};
    }
    function playAccent(name) {
      const [offset,duration,level] = accents[name];
      const {source} = voice(level);
      if (name==='key') source.playbackRate.value = .96+Math.random()*.08;
      source.start(ctx.currentTime,offset,duration);
    }
    function run() {
      if(!recording || !audible() || ctx.state!=='running') return;
      if(!bed) {
        const {source,gain} = voice(0);
        source.loop=true; source.loopStart=.20; source.loopEnd=12.20;
        gain.gain.setTargetAtTime(.105,ctx.currentTime,.30);
        source.start(ctx.currentTime,.20); bed=source;
        if(!booted && performance.now()-born < 3000 && !pending) playAccent('boot');
        booted=true;
      }
      if(pending) {
        const next=pending; pending=null;
        if(performance.now()-next.at<250) playAccent(next.name);
      }
    }
    function wake() {
      if(!audible()) return;
      if(!ctx) {
        const Context=window.AudioContext || window.webkitAudioContext;
        if(!Context) return;
        try {ctx=new Context();} catch {return;}
        master=ctx.createGain(); master.connect(ctx.destination);
        ctx.onstatechange=run;
      }
      master.gain.setTargetAtTime(volume,ctx.currentTime,.025);
      if(!loading) {
        const url=options.assetURL?.(file)||window.PPK_TERMINAL_ASSETS?.[file]||
          window.PPK_ROOM_ASSETS?.[file]||'../media/'+file;
        loading=fetch(url,{signal:events.signal}).then(r=>{
          if(!r.ok) throw new Error('Audio');
          return r.arrayBuffer();
        }).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
          if(!closed) {recording=buffer; run();}
        }).catch(()=>{});
      }
      if(ctx.state==='running') {run();return;}
      if(ctx.state!=='closed' && !resuming) {
        // A browser may keep resume() pending until a gesture. The gesture handler
        // retries synchronously even when the first request was activation-blocked.
        if(navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
        resuming=true;
        ctx.resume().then(run).catch(()=>{}).finally(()=>{resuming=false;});
      }
    }
    function quiet() {
      pending=null; repeat=false;
      if(!ctx) return;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.value=0;
      for(const source of voices) {try {source.stop();} catch {}}
      bed=null;
      if(ctx.state==='running') ctx.suspend().then(()=>{
        if(audible()) wake();
      }).catch(()=>{});
    }
    function cue(name) {
      if(!audible()) return;
      if(recording && ctx.state==='running' && bed) {playAccent(name);return;}
      pending={name,at:performance.now()}; wake();
    }
    function reply(name) {
      const now=performance.now();
      if(repeat || now-lastReply<180) return;
      lastReply=now; cue(name);
    }
    function gesture() {
      if(!audible() || bed && ctx?.state==='running') return;
      if(ctx && resuming && ctx.state!=='running') ctx.resume().then(run).catch(()=>{});
      wake();
    }
    bind(window,'pointerdown',gesture);
    bind(window,'pointerup',gesture);
    bind(window,'keydown',e=>{repeat=e.repeat; if(!repeat) gesture();});
    bind(window,'keyup',()=>{repeat=false;});
    bind(window,'blur',()=>{repeat=false;});
    bind(document,'visibilitychange',()=>{if(document.hidden) quiet();else wake();});
    bind(window,'pagehide',()=>{pageAway=true; quiet();});
    bind(window,'pageshow',()=>{pageAway=false; wake();});
    wake();

    return {
      key(event) {
        const now=performance.now();
        if(event?.isComposing || event?.repeat || repeat || now-lastKey<72) return;
        lastKey=now; cue('key');
      },
      confirm:()=>reply('confirm'), error:()=>reply('error'),
      setEnabled(value) {
        enabled=!!value;
        if(audible()) wake(); else quiet();
      },
      setVolume(value) {
        volume=clipVolume(value);
        if(audible()) wake(); else quiet();
      },
      destroy() {
        if(closed) return;
        closed=true; events.abort(); quiet();
        if(ctx) {ctx.onstatechange=null; ctx.close().catch(()=>{});}
      }
    };
  }
  window.PPKTerminalSound={mount};
})();

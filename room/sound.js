// Gesture-activated field recordings and procedural indoor ambience. Source credits in SOUND-CREDITS.txt.
(() => {
  'use strict';
  let ctx, bus, windBus, curtainFilter, fanBus, noise;
  let enabled = true;
  let windWanted = true;
  let curtainsClosed = false;
  let suspendedForPage = false;
  let roomEntered = false;
  let lastKey = -1;
  let reels = null;

  // The cover and the film share one gesture-unlocked context with the room.
  // Starting the diesel must not also start the wind and heater behind the cover.
  const samples = new Map();
  let roomRecording = null, filmRecording = null, promiseDrum = null, roomRequest = null, filmSerial = 0;
  let screenBus = null;
  const filmVoices = new Set();

  function audioContext() {
    if (!ctx) {
      const Constructor = window.AudioContext || window.webkitAudioContext;
      if (Constructor) ctx = new Constructor();
    }
    return ctx;
  }
  function screenOutput() {
    if (!screenBus) {
      screenBus=ctx.createGain();screenBus.gain.value=enabled?1:0;
      screenBus.connect(ctx.destination);
    }
    return screenBus;
  }
  function resumeContext() {
    if (!enabled || document.hidden) return null;
    const context = audioContext();
    if (context?.state === 'suspended' || context?.state === 'interrupted') context.resume().catch(()=>{});
    return context;
  }
  function asset(name) {
    let record = samples.get(name);
    if (record) return record;
    const file = 'sfx-' + name + '.mp3';
    const url = window.PPK_ROOM_ASSETS?.[file] || 'media/' + file;
    const bytes = fetch(url).then(response=>{
      if (!response.ok) throw new Error('Sound unavailable');
      return response.arrayBuffer();
    }).catch(()=>null);
    record = {bytes,decoded:null};
    samples.set(name,record);
    return record;
  }
  function decode(name) {
    const rec = asset(name);
    rec.decoded ||= rec.bytes.then(bytes=>bytes && ctx.decodeAudioData(bytes)).catch(()=>null);
    return rec.decoded;
  }

  function voice(buffer, target, level, position=0, rate=1) {
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = level;
    source.connect(gain);
    let panner;
    if (position && ctx.createStereoPanner) {
      panner = ctx.createStereoPanner();
      panner.pan.value = position;
      gain.connect(panner).connect(target);
    } else gain.connect(target);
    source.onended = ()=>{source.disconnect(); gain.disconnect(); panner?.disconnect();};
    return {source,gain};
  }
  function fadeVoice(v, time=.065) {
    if (!v) return;
    gainTo(v.gain,0,time/4);
    try {v.source.stop(ctx.currentTime+time);} catch {}
  }

  function engine(allowed) {
    const loopStart = 5.75, loopEnd = 11.75;
    let active = null, serial = 0;
    if (allowed()) asset('diesel');
    function stop(seconds=.12) {++serial; fadeVoice(active,seconds); active=null;}
    return {stop,close:stop,start(idling=false) {
      stop();
      if (!allowed() || !resumeContext()) return;
      const job=serial, started=performance.now();
      decode('diesel').then(buffer=>{
        if (!buffer || job!==serial || !enabled || !allowed() || document.hidden) return;
        active=voice(buffer,screenOutput(),0);
        const {source,gain}=active;
        source.loop=true; source.loopStart=loopStart; source.loopEnd=loopEnd;
        const now=ctx.currentTime;
        gain.gain.setValueAtTime(0,now);
        gain.gain.linearRampToValueAtTime(.77,now+(idling?.10:.018));
        const elapsed=(performance.now()-started)/1000;
        // If audio-device initialization took a moment keep the catch in sync
        // with the headlights. Normal starts retain the entire starter transient.
        source.start(now,idling?loopStart:Math.min(elapsed,.20));
      });
    }};
  }
  function primeFilm() {
    if (!resumeContext()) return;
    const job=++filmSerial;
    decode('ideal-v18').then(buffer=>{if(job===filmSerial)filmRecording=buffer;});
    decode('archive-snare').then(buffer=>{if(job===filmSerial)promiseDrum=buffer;});
  }
  // Start, length and playback gain in the scored impact recording.
  const filmCues = [
    [0, .94, .44],       // Использовать
    [1.04, .21, .19],   // и
    [1.37, .71, .49],   // владеть
    [2.21, 1.04, .33],  // это одно и то же?
    [0, 1.13, .58],     // second promise: the separate acoustic snare take
    [4.15, .85, .41],   // third promise: a lower, damped echo
  ];
  function impact(stage) {
    const recording = stage === 4 ? promiseDrum : filmRecording;
    if (!enabled || document.hidden || !recording || ctx?.state!=='running') return;
    const cue = filmCues[stage];
    if (!cue) return;
    const [start, duration, level] = cue;
    const v=voice(recording,screenOutput(),level);
    filmVoices.add(v);
    v.source.addEventListener('ended',()=>filmVoices.delete(v),{once:true});
    v.source.start(ctx.currentTime, start, duration);
  }
  function stopFilm() {
    ++filmSerial;
    for (const v of filmVoices) fadeVoice(v);
    filmVoices.clear(); filmRecording=null; promiseDrum=null;
  }

  function prepareRoom() {
    roomRequest ||= decode('room-mechanics').then(buffer=>(roomRecording=buffer));
    return roomRequest;
  }
  function foley(name, at, level, position=0, rate=1) {
    const cue = roomCues[name];
    if (!cue || !roomRecording) return false;
    const v=voice(roomRecording,bus,level,position,rate);
    v.source.start(at,cue[0],cue[1]);
    return true;
  }

  const roomCues = {
    insert: [0.05,1.5524],
    eject: [1.6674,1.1],
    tape: [2.8323,0.5775],
    curtainOpen: [3.4748,1.306],
    curtainClose: [4.8458,1.15],
    lightOn: [6.0607,0.148],
    lightOff: [6.2737,0.257],
    key: [6.5957,0.1951],
    knob: [6.8558,0.129],
    paper: [7.0497,0.678],
    wick: [7.7927,0.349],
    metal: [8.2067,0.23],
  };

  function windLevel() {
    if (!windWanted) return 0;
    return curtainsClosed ? .31 : 1;
  }

  function gainTo(node, value, seconds) {
    if (!node || !ctx) return;
    const gain = node.gain;
    const now = ctx.currentTime;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else {
      const current = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(current, now);
    }
    gain.setTargetAtTime(value, now, seconds);
  }

  function makeNoiseBuffer() {
    const duration = 6.3;
    const length = Math.round(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x7e3b91;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      data[i] = (seed / 0x80000000) - 1;
    }
    return buffer;
  }

  function filter(type, freq, q) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = freq;
    node.Q.value = q;
    return node;
  }

  function pan(node, destination, position) {
    if (ctx.createStereoPanner && position) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = position;
      node.connect(panner).connect(destination);
      return;
    }
    node.connect(destination);
  }

  function lfo(target, hz, amplitude, type = 'sine') {
    const mod = ctx.createOscillator();
    mod.type = type;
    mod.frequency.value = hz;
    const depth = ctx.createGain();
    depth.gain.value = amplitude;
    mod.connect(depth).connect(target);
    mod.start();
  }

  function windLayer(position, frequency, quality, floor, gust, speed, offset) {
    const breeze = ctx.createBufferSource();
    breeze.buffer = noise;
    breeze.loop = true;
    const shelter = filter('highpass', 68, .63);
    const resonance = filter('bandpass', frequency, quality);
    const distant = filter('lowpass', 1400, .6);
    const volume = ctx.createGain();
    volume.gain.value = floor;
    lfo(volume.gain, speed, gust);
    lfo(resonance.frequency, speed * 1.8, frequency * .22);
    breeze.connect(shelter).connect(resonance).connect(distant).connect(volume);
    pan(volume, windBus, position);
    breeze.start(0, offset);
  }

  function init() {
    if (!audioContext()) return;
    prepareRoom();
    noise = makeNoiseBuffer();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -13;
    limiter.knee.value = 15;
    limiter.ratio.value = 4;
    bus = ctx.createGain();
    bus.gain.value = enabled ? .68 : 0;
    bus.connect(limiter).connect(ctx.destination);
    windBus = ctx.createGain();
    windBus.gain.value = 0;
    curtainFilter=filter('lowpass',curtainsClosed?335:2700,.63);
    windBus.connect(curtainFilter).connect(bus);
    // Two broad, slow-moving bands heard through a closed window.
    windLayer(-.43, 245, .62, .085, .035, .076, 0);
    windLayer(-.18, 680, 1.08, .048, .028, .111, 2.13);
    // The heater is inside. Its small fan stays in the right of the stereo
    // field when the curtains muffle the gusts from the window on the left.
    fanBus=ctx.createGain();fanBus.gain.value=0;pan(fanBus,bus,.56);
    const blower=ctx.createBufferSource();blower.buffer=noise;blower.loop=true;
    blower.connect(filter('bandpass',305,.74)).connect(fanBus);blower.start(0,2.3);
    gainTo(fanBus, windWanted ? .036 : 0, .65);
    gainTo(windBus, windLevel(), .65);
  }

  function unlock() {
    if (!roomEntered || !enabled || document.hidden) return;
    try {
      if (!bus && enabled) init();
      if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && enabled) {
        ctx.resume().catch(() => {});
      }
    } catch { /* A browser may withhold its audio device. Visual interaction continues. */ }
  }

  function enterRoom({sound=true,curtains=false}={}) {
    if (roomEntered) return;
    roomEntered=true;
    setEnabled(sound !== false);
    setCurtains(curtains === true);
    // A returning visitor can open a fresh tab with no user activation. Try now;
    // browsers that require a gesture get another opportunity on the first touch
    // or key anywhere, including the account dialog and the room background.
    const resumeOnInput = () => {
      if (!bus || ctx?.state !== 'running') unlock();
    };
    for (const event of ['pointerdown','pointerup','keydown','click']) {
      document.addEventListener(event,resumeOnInput,{capture:true,passive:true});
    }
    unlock();
  }

  function setEnabled(value) {
    const wasEnabled = enabled;
    enabled = !!value;
    if (!enabled) {setReel(0); stopFilm();}
    if (!wasEnabled && enabled && roomEntered) unlock();
    gainTo(bus, enabled ? .68 : 0, .008);
    gainTo(screenBus, enabled ? 1 : 0, .008);
  }
  function setAmbient(value) {
    windWanted = !!value;
    gainTo(windBus, windLevel(), .2);
    gainTo(fanBus, windWanted ? .036 : 0, .2);
  }
  function setCurtains(value){
    curtainsClosed=!!value;
    if(!curtainFilter)return;
    const now=ctx.currentTime,frequency=curtainFilter.frequency;
    if(frequency.cancelAndHoldAtTime)frequency.cancelAndHoldAtTime(now);
    else{const current=frequency.value;frequency.cancelScheduledValues(now);frequency.setValueAtTime(current,now);}
    frequency.setTargetAtTime(curtainsClosed?335:2700,now,.24);
    gainTo(windBus, windLevel(), .28);
  }

  function envelope(duration, level, at, attack) {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(.0001, at);
    amp.gain.exponentialRampToValueAtTime(level, at + attack);
    amp.gain.exponentialRampToValueAtTime(.0001, at + duration);
    return amp;
  }

  function grit(at, length, frequency, q, level, position = 0) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const band = filter('bandpass', frequency, q);
    const amp = envelope(length, level, at, Math.min(length * .15, .009));
    source.connect(band).connect(amp);
    pan(amp, bus, position);
    source.start(at, Math.random() * 4.5);
    source.stop(at + length + .008);
  }

  function pitch(at, length, startHz, endHz, level, type = 'sine', position = 0) {
    const source = ctx.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(startHz, at);
    source.frequency.exponentialRampToValueAtTime(endHz, at + length);
    const amp = envelope(length, level, at, Math.min(.012, length * .1));
    source.connect(amp);
    pan(amp, bus, position);
    source.start(at);
    source.stop(at + length + .008);
  }

  function key(at, position = 0, strength = 1) {
    if (foley('key',at,.43*strength,position,.96+Math.random()*.10)) return;
    grit(at, .038, 1900, .8, .18 * strength, position);
    pitch(at, .058, 173, 104, .07 * strength, 'sine', position);
    grit(at + .046, .032, 1080, .68, .1 * strength, position);
  }

  function transport(at, ejecting) {
    const left = -.18;
    if (foley(ejecting?'eject':'insert',at,.64,left)) return;
    key(at, left, .85);
    const start = at + .075;
    grit(start, .27, ejecting ? 2100 : 1550, .69, .2, left);
    pitch(start, .28, ejecting ? 138 : 94, ejecting ? 86 : 141, .048, 'triangle', left);
    grit(start + .13, .1, 890, .95, .16, left);
    grit(start + .24, .079, 710, .7, .30, left);
    pitch(start + .24, .08, 124, 62, .1, 'sine', left);
    grit(start + .29, .033, 2600, 1, .12, left);
  }

  function setReel(direction) {
    if (reels && reels.direction===direction) return;
    if (reels) {
      const {sources,level,motor}=reels;
      const now=ctx.currentTime;
      gainTo(level,.0001,.017);
      motor.frequency.cancelScheduledValues(now);
      motor.frequency.setTargetAtTime(62,now,.03);
      motor.onended=()=>{
        for (const source of sources) source.disconnect();
        level.disconnect();
      };
      for (const source of sources) source.stop(now+.085);
      if (enabled && !document.hidden) grit(now+.035,.045,920,.65,.10,-.2);
      reels=null;
    }
    if (!direction || !enabled || document.hidden || !bus || ctx.state==='closed') return;
    const t=ctx.currentTime, backwards=direction<0;
    key(t,-.20,.74);
    const level=ctx.createGain();
    level.gain.setValueAtTime(.0001,t);
    level.gain.exponentialRampToValueAtTime(.11,t+.085);
    pan(level,bus,-.20);

    // Motor pitch and gear chatter rise together as the tape picks up speed.
    const motor=ctx.createOscillator(), flutter=ctx.createOscillator();
    const wobble=ctx.createGain();
    motor.type='triangle';
    motor.frequency.setValueAtTime(78,t);
    motor.frequency.exponentialRampToValueAtTime(backwards?248:207,t+.18);
    flutter.frequency.value=backwards?17:13;
    wobble.gain.value=7;
    flutter.connect(wobble).connect(motor.frequency);
    motor.connect(level);
    const tape=ctx.createBufferSource();
    tape.buffer=noise;
    tape.loop=true;
    tape.playbackRate.value=backwards?1.28:1.06;
    tape.connect(filter('bandpass',backwards?1730:1350,.9)).connect(level);
    motor.start(t);flutter.start(t);tape.start(t,1.7);
    reels={direction,motor,level,sources:[motor,flutter,tape]};
  }

  function play(name = 'click') {
    if (!enabled || document.hidden || !bus || ctx.state === 'closed') return;
    if (ctx.state !== 'running' && !navigator.userActivation?.isActive) return;
    const at = ctx.currentTime + .009;
    switch (name) {
      case 'paper': foley('paper',at,.49,.26);break;
      case 'knob': foley('knob',at,.41,-.19);break;
      case 'evoKey':
        if (foley('knob',at,.55,-.34,.94+Math.random()*.10)) break;
        key(at,-.34,.65);break;
      case 'evoLink':
        pitch(at,.15,410,614,.032,'sine',-.34);
        pitch(at+.13,.19,614,820,.026,'sine',-.34);break;
      case 'evoAccept':
        key(at,-.34,.57);
        pitch(at+.04,.15,608,682,.043,'sine',-.34);
        pitch(at+.12,.22,912,1018,.030,'sine',-.34);break;
      case 'evoInsert': case 'evoEject': {
        const insert=name==='evoInsert', travel=window.PPK_EVO_TRAVEL_MS/1000, pos=-.34;
        key(at,pos,.58);
        const release=at+travel*(insert?.089:.91);
        if(!foley('knob',release,.39,pos,1.08))grit(release,.042,2800,.81,.14,pos);
        const contact=at+travel*(insert?.615:.394);
        if (!foley('metal',contact,.49,pos,insert?1:.87)) grit(contact,.056,2010,.93,.20,pos);
        pitch(contact+.018,.075,255,122,.058,'triangle',pos);
        const motor=at+travel*(insert?.62:.038);
        pitch(motor,travel*.332,insert?94:155,insert?147:86,.049,'triangle',pos);
        grit(motor+.035,travel*.332,940,.74,.1,pos);
        if(insert){
          const ready=at+travel*.934;
          pitch(ready,.15,608,682,.043,'sine',pos);
          pitch(ready+.09,.22,912,1018,.030,'sine',pos);
        }else{
          grit(at+travel*.99,.072,740,.65,.14,pos);
        }
        break;
      }
      case 'curtains': {
        const left=-.48;
        if (foley(curtainsClosed?'curtainClose':'curtainOpen',at,.59,left)) break;
        grit(at,.52,1060,.59,.105,left);
        grit(at+.18,.54,1760,.66,.076,left);
        for(let i=0;i<5;i++){
          const tap=at+.07+i*.119;
          grit(tap,.031,2350+i*105,1.4,.055,left);
          pitch(tap,.041,720-i*21,461,.014,'sine',left);
        }
        break;
      }
      case 'lightOn': case 'lightOff': case 'ceilingSwitch':
        if (foley(name==='lightOff'?'lightOff':'lightOn',at,.66,.30)) break;
        grit(at,.023,2920,1.12,.29,.30);
        pitch(at,.058,249,91,.083,'sine',.30);
        grit(at+.048,.028,1380,.66,.10,.30);break;
      case 'wick': case 'wickLeft': case 'wickRight': {
        const position=name==='wickLeft'?-.46:name==='wickRight'?.50:0;
        if (foley('wick',at,.51,position,.94+Math.random()*.08)) break;
        grit(at,.17,1280,1.24,.098,position);
        grit(at+.042,.1,1950,.72,.064,position);
        pitch(at+.123,.043,365,180,.022,'triangle',position);break;
      }
      case 'insert': case 'eject':
        transport(at, name === 'eject'); break;
      case 'tape': case 'tape1': case 'tape2': case 'audio1': case 'audio2': {
        const p = name === 'audio1' || name === 'audio2' ? .13 : -.25;
        if (foley('tape',at,.52,p)) break;
        grit(at, .095, 2300, .8, .15, p);
        pitch(at + .019, .057, 197, 145, .06, 'sine', p);
        grit(at + .1, .028, 1100, 1.1, .1, p); break;
      }
      case 'tv': case 'vcr': case 'play': case 'pause': case 'stop':
        if (foley('knob',at,.49,-.23,.9)) break;
        key(at, -.23);
        grit(at + .092, .086, 670, .75, .14, -.23); break;
      case 'terminal': case 'key':
        if (at - lastKey < .035) break;
        lastKey = at;
        key(at, .31, name === 'terminal' ? .95 : .57); break;
      case 'tablet': case 'open': case 'history':
        key(at, .25, .46);
        pitch(at + .024, .075, 570, 690, .026, 'sine', .2); break;
      case 'close':
        pitch(at, .083, 492, 320, .033); break;
      case 'accept':
        key(at, 0, .58);
        pitch(at + .05, .058, 412, 440, .029);
        pitch(at + .104, .10, 582, 617, .027); break;
      case 'seek':
        grit(at, .055, 1820, .8, .12); break;
      case 'toggle': default:
        key(at, 0, .64); break;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && roomEntered) {
      suspendedForPage = false;
      unlock();
      return;
    }
    if (!ctx || ctx.state === 'closed') return;
    if (document.hidden && ctx.state === 'running') {
      suspendedForPage = true;
      ctx.suspend().catch(() => {});
    } else if (!document.hidden && suspendedForPage) {
      suspendedForPage = false;
      if (enabled) resumeContext();
    }
  });

  window.PPK_SOUNDS = {engine,primeFilm,impact,stopFilm};
  window.roomSound = { enterRoom, unlock, setEnabled, setAmbient, setCurtains, setReel, play };
})();

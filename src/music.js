/* Solstice score: a driving indie-electro track, written in Web Audio, nothing downloaded, scored to the story.

   Built to avoid the tells of machine-made music:
   - drums are synthesised the way drum machines do it, not as bare noise: 808-style hats from six square waves at
     inharmonic ratios, a snare with a tuned body under its noise and a clap layered in, a kick with a separate click and body
   - a plucked, palm-muted guitar (Karplus-Strong string model), double-tracked hard left and right like a real overdub
   - nothing repeats exactly: 8-bar phrases that change at bars 4 and 8 (fills, pickups, a crash on the downbeat), ghost notes,
     accents, per-instrument timing (snare a hair late, hats a hair early), every note's velocity and tuning slightly different
   - slow drift on pitch and filters, tape-style saturation, a real build (the band drops out, a roll speeds up) before each hit,
     and an ending that resolves instead of fading out mid-loop
   Key: F# minor for the chapters, lifting to A major for the reveal's chorus. 122 bpm.
   Verse: F#m – D – A – E.  Chorus: A – E – F#m – D.  The hook is original.
   Story cues: orb (the band as if through a wall) · wait · spiral (the wall comes down: filter opens, riser, roll)
               chapter n (a hit on the band; the groove restarts on it and gains a layer per chapter)
               page (one muted guitar note) · reveal (the chorus in A) · close (the outro that lands) · summary · stop
   The same engine renders offline (scripts/score-preview) so the arc can be heard without the app. */
(function(){
const BPM=122,BEAT=60/BPM,BAR=BEAT*4,S16=BEAT/4;
const m2f=m=>440*Math.pow(2,(m-69)/12);
// chords: bass root (MIDI), guitar voicing (low to high), synth voicing
const CH={
  Fsm:{r:42,g:[54,61,66,69],s:[61,64,69,73]},  D:{r:38,g:[50,57,62,66],s:[62,66,69,74]},
  A:{r:45,g:[52,57,61,64],s:[61,64,69,73]},    E:{r:40,g:[52,59,64,68],s:[59,64,68,71]} };
const VERSE=['Fsm','D','A','E'],CHORUS=['A','E','Fsm','D'];
// the chorus hook (16th positions over two bars, MIDI): a rising call, a falling answer
const HOOK=[[0,73],[3,76],[6,78],[8,76],[10,73],[14,71],[16,73],[19,76],[22,81],[24,80],[26,78],[28,76]];
// chapter three's counter-riff (one bar; bar 4 of each phrase lifts its second half)
const RIFF=[[0,69],[2,71],[3,73],[6,71],[8,69],[10,66],[12,68],[14,64]];

function Score(ctx,{out}={}){
  const SR=ctx.sampleRate,rnd=(a,b)=>a+Math.random()*(b-a);
  /* ---------- rendered sounds (made once, played as buffers) ---------- */
  const buf=(sec,fill,ch=1)=>{const n=Math.ceil(sec*SR),b=ctx.createBuffer(ch,n,SR);for(let c=0;c<ch;c++)fill(b.getChannelData(c),n,c);return b};
  const hatBuf=open=>buf(open?.45:.09,(d,n)=>{   // 808 method: six square waves at metallic ratios, then filtered in the graph
    const fs=[205.3,304.4,369.6,522.7,540,800].map(f=>f*1.62),ph=fs.map(()=>Math.random());
    for(let i=0;i<n;i++){let s=0;for(let k=0;k<6;k++){ph[k]+=fs[k]/SR;s+=(ph[k]%1<.5?1:-1)}d[i]=s/6*Math.exp(-(i/SR)/(open?.11:.018))}});
  const HAT=hatBuf(false),OHAT=hatBuf(true);
  const NOISE=buf(1.2,(d,n)=>{for(let i=0;i<n;i++)d[i]=Math.random()*2-1});
  // plucked string (Karplus-Strong), cached per note and mute; the two channels are two different takes
  const ksCache={};
  function ks(m,mute){const key=m+'|'+mute;if(ksCache[key])return ksCache[key];
    const f=m2f(m),b=buf(mute?.32:1.6,(d,n)=>{const P=Math.max(2,Math.round(SR/f)),line=new Float32Array(P);
      for(let i=0;i<P;i++)line[i]=Math.random()*2-1;
      for(let k=0;k<3;k++)for(let i=1;i<P;i++)line[i]=(line[i]+line[i-1])*.5;   // a softer pick
      const damp=mute?.488:.4985;
      for(let i=0;i<n;i++){const j=i%P,nx=(j+1)%P;const v=(line[j]+line[nx])*damp;d[i]=line[j];line[j]=v}
      let peak=0;for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(d[i]));for(let i=0;i<n;i++){const fade=i>n-400?(n-i)/400:1;d[i]=d[i]/(peak||1)*fade}},2);
    return ksCache[key]=b}

  /* ---------- the mix ---------- */
  const master=ctx.createGain();master.gain.value=0;
  const drive=ctx.createWaveShaper();{const c=new Float32Array(2048);for(let i=0;i<2048;i++){const x=i/1023.5-1;c[i]=Math.tanh(1.8*x)/Math.tanh(1.8)}drive.curve=c;drive.oversample='4x'}
  const glue=ctx.createDynamicsCompressor();glue.threshold.value=-16;glue.ratio.value=2.5;glue.attack.value=.02;glue.release.value=.2;glue.knee.value=8;
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=30;
  const air=ctx.createBiquadFilter();air.type='highshelf';air.frequency.value=9000;air.gain.value=2;
  // the "wall": everything passes through it; nearly closed for the orb (the band in the next room), open for the chapters
  const wall=ctx.createBiquadFilter();wall.type='lowpass';wall.frequency.value=480;wall.Q.value=.9;
  const music=ctx.createGain();music.gain.value=.5;const gapG=ctx.createGain();music.connect(gapG).connect(wall).connect(drive).connect(hp).connect(air).connect(glue).connect(master).connect(out||ctx.destination);
  const verb=ctx.createConvolver();verb.buffer=buf(2.2,(d,n)=>{for(let i=0;i<n;i++){const t=i/SR;   // a room: early reflections, then a smooth tail
      d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3)*(t<.008?0:1)*(t<.06&&Math.random()<.012?3:1)}},2);
  const verbIn=ctx.createGain(),vhp=ctx.createBiquadFilter();vhp.type='highpass';vhp.frequency.value=300;verbIn.connect(vhp).connect(verb);const vout=ctx.createGain();vout.gain.value=.4;verb.connect(vout).connect(music);
  const delay=ctx.createDelay(1),dfb=ctx.createGain(),dlp=ctx.createBiquadFilter(),dout=ctx.createGain();delay.delayTime.value=BEAT*.75;dfb.gain.value=.32;dlp.type='lowpass';dlp.frequency.value=2800;dout.gain.value=.28;
  delay.connect(dlp).connect(dfb).connect(delay);dlp.connect(dout).connect(music);
  const pump=ctx.createGain();pump.connect(music);   // bass, guitars and synths duck under the kick
  const mk=(dest,lvl,rev=0,dly=0,pan=0)=>{const g=ctx.createGain();g.gain.value=lvl;let n=g;if(pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);n=p}
    n.connect(dest);if(rev){const s=ctx.createGain();s.gain.value=rev;n.connect(s).connect(verbIn)}if(dly){const s=ctx.createGain();s.gain.value=dly;n.connect(s).connect(delay)}return g};
  const B={kick:mk(music,1),snare:mk(music,.9,.18),hat:mk(music,.55,0,0,.18),crash:mk(music,.35,.3,0,-.2),
    bass:mk(pump,.85),gtL:mk(pump,.62,.12,0,-.75),gtR:mk(pump,.62,.12,0,.75),syn:mk(pump,.42,.3,.12),lead:mk(pump,.5,.22,.3),fx:mk(music,.6,.35)};
  // slow drift: tuning and tone wander a little, like old gear
  const drift=ctx.createOscillator(),dg=ctx.createGain();drift.frequency.value=.07;dg.gain.value=4;drift.connect(dg);drift.start();
  const tone=ctx.createBiquadFilter();tone.type='lowpass';tone.frequency.value=3800;tone.Q.value=.5;tone.connect(B.syn);
  const tl=ctx.createOscillator(),tg=ctx.createGain();tl.frequency.value=.11;tg.gain.value=900;tl.connect(tg).connect(tone.frequency);tl.start();

  /* ---------- instruments ---------- */
  const play=(b,t,dest,{rate=1,gain=1,dur}={})=>{const s=ctx.createBufferSource();s.buffer=b;s.playbackRate.value=rate;const g=ctx.createGain();g.gain.value=gain;s.connect(g).connect(dest);s.start(t);if(dur)s.stop(t+dur);return g};
  function kick(t,v=1){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(165,t);o.frequency.exponentialRampToValueAtTime(48,t+.06);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.5*v,t+.002);g.gain.setTargetAtTime(.0001,t+.06,.06);o.connect(g).connect(B.kick);o.start(t);o.stop(t+.5);
    play(NOISE,t,B.kick,{gain:.16*v,dur:.01});   // the beater click
    pump.gain.cancelScheduledValues(t);pump.gain.setValueAtTime(1,t);pump.gain.linearRampToValueAtTime(.45,t+.008);pump.gain.setTargetAtTime(1,t+.02,.085)}
  function snare(t,v=1,ghost=false){const tt=t+.006;   // laid back a hair
    [185,330].forEach((f,k)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(f*1.15,tt);o.frequency.exponentialRampToValueAtTime(f,tt+.03);
      g.gain.setValueAtTime(.0001,tt);g.gain.exponentialRampToValueAtTime((k?.12:.22)*v,tt+.002);g.gain.exponentialRampToValueAtTime(.0001,tt+(ghost?.05:.12));o.connect(g).connect(B.snare);o.start(tt);o.stop(tt+.2)});
    const s=ctx.createBufferSource();s.buffer=NOISE;const f=ctx.createBiquadFilter(),f2=ctx.createBiquadFilter(),g=ctx.createGain();f.type='bandpass';f.frequency.value=rnd(3600,4400);f.Q.value=.6;f2.type='highpass';f2.frequency.value=900;
    g.gain.setValueAtTime(.0001,tt);g.gain.exponentialRampToValueAtTime(.42*v,tt+.002);g.gain.exponentialRampToValueAtTime(.0001,tt+(ghost?.06:.2));s.connect(f2).connect(f).connect(g).connect(B.snare);s.start(tt,rnd(0,1));s.stop(tt+.3);
    if(!ghost)[0,.012,.026].forEach(o=>{const c=ctx.createBufferSource();c.buffer=NOISE;const cf=ctx.createBiquadFilter(),cg=ctx.createGain();cf.type='bandpass';cf.frequency.value=1400;cf.Q.value=1.1;   // a clap layered in
      cg.gain.setValueAtTime(.0001,tt+o);cg.gain.exponentialRampToValueAtTime(.18*v,tt+o+.002);cg.gain.exponentialRampToValueAtTime(.0001,tt+o+(o>.02?.16:.025));c.connect(cf).connect(cg).connect(B.snare);c.start(tt+o,rnd(0,1));c.stop(tt+o+.2)})}
  function hat(t,v=1,open=false){const s=ctx.createBufferSource();s.buffer=open?OHAT:HAT;s.playbackRate.value=rnd(.97,1.03);   // pushed a hair
    const f=ctx.createBiquadFilter(),h=ctx.createBiquadFilter(),g=ctx.createGain();f.type='bandpass';f.frequency.value=10000;f.Q.value=.8;h.type='highpass';h.frequency.value=7000;g.gain.value=.5*v;
    s.connect(h).connect(f).connect(g).connect(B.hat);s.start(Math.max(0,t-.004))}
  function crash(t,v=1){const s=ctx.createBufferSource();s.buffer=OHAT;s.playbackRate.value=.62;const g=ctx.createGain(),h=ctx.createBiquadFilter();h.type='highpass';h.frequency.value=4500;
    g.gain.setValueAtTime(.9*v,t);g.gain.setTargetAtTime(.0001,t+.05,.5);s.connect(h).connect(g).connect(B.crash);s.start(t);
    const n=ctx.createBufferSource();n.buffer=NOISE;n.loop=true;const ng=ctx.createGain(),nh=ctx.createBiquadFilter();nh.type='highpass';nh.frequency.value=6000;ng.gain.setValueAtTime(.16*v,t);ng.gain.setTargetAtTime(.0001,t+.02,.7);n.connect(nh).connect(ng).connect(B.crash);n.start(t);n.stop(t+3)}
  function tom(t,m,v=1){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(m2f(m)*1.6,t);o.frequency.exponentialRampToValueAtTime(m2f(m),t+.05);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.4*v,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+.28);o.connect(g).connect(B.snare);o.start(t);o.stop(t+.3)}
  function bass(t,m,len,v=1){   // a driven pick bass: saw plus sub, a filter that bites on each note
    const o=ctx.createOscillator(),sub=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain();o.type='sawtooth';o.frequency.value=m2f(m);o.detune.value=rnd(-4,4);sub.frequency.value=m2f(m);
    f.type='lowpass';f.Q.value=3;f.frequency.setValueAtTime(260+1500*v,t);f.frequency.exponentialRampToValueAtTime(240,t+.16);
    const sg=ctx.createGain();sg.gain.value=.5;sub.connect(sg).connect(g);o.connect(f).connect(g).connect(B.bass);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.17*v,t+.004);g.gain.setTargetAtTime(.12*v,t+.01,.1);g.gain.setTargetAtTime(.0001,t+len,.02);
    [o,sub].forEach(x=>{x.start(t);x.stop(t+len+.15)})}
  function guitar(t,m,v=1,mute=true,side=0){   // double-tracked: two takes a few ms apart, hard left and right (side: one take only)
    [B.gtL,B.gtR].forEach((dest,k)=>{if(side&&((side<0)!==(k===0)))return;const s=ctx.createBufferSource();s.buffer=ks(m,mute);s.playbackRate.value=Math.pow(2,rnd(-4,4)/1200);
      const g=ctx.createGain(),f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=mute?2200:4200;g.gain.value=v*rnd(.85,1.05);
      s.connect(f).connect(g).connect(dest);s.start(t+(k?rnd(.006,.014):0))})}
  function strum(t,name,v=1,mute=false,down=true){const g=CH[name].g,o=down?g:[...g].reverse();o.forEach((m,i)=>guitar(t+i*rnd(.009,.016),m,v*(1-i*.06),mute))}
  function synth(t,name,len,v=1){   // a wide saw stack for the chorus
    CH[name].s.forEach(m=>[-11,-3,4,12].forEach(dt=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='sawtooth';o.frequency.value=m2f(m);o.detune.value=dt+rnd(-2,2);dg.connect(o.detune);
      g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.022*v,t+.03);g.gain.setTargetAtTime(.016*v,t+.05,.3);g.gain.setTargetAtTime(.0001,t+len,.12);o.connect(g).connect(tone);o.start(t);o.stop(t+len+.8)}))}
  function lead(t,m,len,v=1,glideFrom){   // a singing lead: two oscillators, a little portamento, vibrato that arrives late
    const o=ctx.createOscillator(),o2=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain(),vib=ctx.createOscillator(),vg=ctx.createGain();
    o.type='sawtooth';o2.type='square';const fr=m2f(m);[o,o2].forEach(x=>{x.frequency.setValueAtTime(glideFrom?m2f(glideFrom):fr,t);x.frequency.exponentialRampToValueAtTime(fr,t+(glideFrom?.06:.001))});o2.detune.value=7;
    vib.frequency.value=5.4;vg.gain.setValueAtTime(0,t);vg.gain.linearRampToValueAtTime(fr*.006,t+Math.min(len,.35));vib.connect(vg);vg.connect(o.frequency);vg.connect(o2.frequency);
    f.type='lowpass';f.Q.value=2;f.frequency.setValueAtTime(1800+1800*v,t);f.frequency.setTargetAtTime(1400,t+.05,.2);
    const g2=ctx.createGain();g2.gain.value=.35;o2.connect(g2).connect(f);o.connect(f).connect(g).connect(B.lead);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.1*v,t+.012);g.gain.setTargetAtTime(.075*v,t+.03,.2);g.gain.setTargetAtTime(.0001,t+len,.05);
    [o,o2,vib].forEach(x=>{x.start(t);x.stop(t+len+.3)})}
  function riser(t,dur,v=1){const s=ctx.createBufferSource();s.buffer=NOISE;s.loop=true;const f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='bandpass';f.Q.value=3;
    f.frequency.setValueAtTime(300,t);f.frequency.exponentialRampToValueAtTime(9000,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16*v,t+dur*.97);g.gain.linearRampToValueAtTime(0,t+dur);
    s.connect(f).connect(g).connect(B.fx);s.start(t);s.stop(t+dur+.05)}
  function roll(t,dur){   // a snare roll that speeds up: 8ths, then 16ths, then 32nds, getting louder; stops just short of the hit
    let x=t;const end=t+dur-.09;while(x<end){const k=(x-t)/dur,step=k<.4?S16*2:k<.75?S16:S16/2;snare(x-.006,.25+.7*k,k<.5);x+=step}}
  function sub(t,v=1){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(62,t);o.frequency.exponentialRampToValueAtTime(38,t+.8);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.3*v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+1);o.connect(g).connect(B.kick);o.start(t);o.stop(t+1.1)}
  function gap(hit,len){   // a breath of silence right before a drop: the hit lands harder after nothing
    const g=gapG.gain;g.setValueAtTime(1,hit-len-.03);g.linearRampToValueAtTime(.02,hit-len);g.setValueAtTime(.02,hit-.002);g.linearRampToValueAtTime(1,hit)}
  function openWall(t,to,dur){wall.frequency.cancelScheduledValues(t);wall.frequency.setValueAtTime(wall.frequency.value,t);wall.frequency.exponentialRampToValueAtTime(to,t+dur)}

  /* ---------- the arrangement ---------- */
  let sec='off',secAt=0,layer=0,step=0,nextAt=0,pending=[],chordNow='Fsm';
  const vel=(base,spread=.12)=>Math.max(.05,base*(1+rnd(-spread,spread)));
  function playStep(t,i){
    if(sec==='hold')return;   // the band drops out under the swell
    const bar=Math.floor(i/16),s=i%16,ph=bar%8;   // ph: position in the 8-bar phrase
    const chorus=sec==='chorus',outro=sec==='outro'||sec==='summary',intro=sec==='orb'||sec==='wait'||sec==='spiral';
    const name=outro?['D','E','A','A'][Math.min(bar,3)]:(chorus?CHORUS:VERSE)[bar%4];if(s===0)chordNow=name;const c=CH[name];
    const L=chorus?4:intro?1:layer,fill=ph===7&&s>=12&&!outro&&!intro;
    const lv=(sec==='summary'?.55:1)*(intro?.5:chorus?1.12:outro?.9:[1,.62,.78,.92][L]);   // each chapter a step up; the chorus on top
    if(outro&&bar>=4){if(s===0&&bar%2===0)strum(t,'A',.35*lv,false);return}   // the band has stopped: one ringing chord every other bar
    // --- drums ---
    if(fill){if(s===12)tom(t,50,.9);if(s===13)tom(t,47,.85);if(s===14)tom(t,43,.9);if(s===15)snare(t,.9)}
    else{
      const four=L>=2;
      if(four?s%4===0:(s===0||s===10||(s===8&&ph%2===1)))kick(t,vel(s===0?1:.88,.05)*lv);
      if(s===4||s===12)snare(t,vel(.95,.06)*lv);   // backbeat
      if(L>=2&&(s===7||s===15)&&Math.random()<.55)snare(t,vel(.22),true);   // ghost notes
      if(!intro||sec==='spiral'){if(s%2===0)hat(t,vel(s%4===2?1:.55)*lv);if(L>=3&&s%2===1)hat(t,vel(.3)*lv)}
      if(chorus&&s%4===2)hat(t,vel(.7),true);
    }
    if(s===0&&ph===0&&L>=2&&!intro&&i>0)crash(t,.7*lv);
    // --- bass: driving 8ths from chapter two (quarters in chapter one, out in the intro); a pickup at the end of bar 4 ---
    if(!intro&&(L>=2||s%4===0)){
      if(s%2===0)bass(t,(s===14&&ph%4===3)?c.r+12:c.r,S16*1.8,vel(s%4===0?1:.78,.06)*lv);
      if(ph===3&&s===15)bass(t,c.r+7,S16*.9,.7*lv)}
    // --- guitars: palm-muted 8ths the whole way; open strums once the third chapter is in ---
    if(s%2===0){const g=c.g,note=s%4===0?g[0]:g[1+((s>>2)%2)];guitar(t,note,vel(s%4===0?.95:.7)*lv*(intro?1.5:1),true)}   // the guitar leads the intro
    if(L>=3&&(s===0||s===6||s===10))strum(t,name,vel(chorus?.85:.55)*lv,false,s!==6);
    // --- synths: the chorus' wide chords; chapter three's riff ---
    if(chorus&&s===0)synth(t,name,BAR*.95,1.1);
    if(L===3)RIFF.forEach(([a,m])=>{if(a===s)lead(t,ph%4===3&&a>=8?m+5:m,S16*1.6,.5*lv)});
    // --- the hook, chorus only, an octave down on the second pass ---
    if(chorus){const at=(bar%2)*16+s,oct=bar>=4?-12:0;HOOK.forEach(([a,m],k)=>{if(a===at)lead(t,m+oct,S16*(k%4===3?2.6:1.7),.9,k?HOOK[k-1][1]+oct:0)})}
    if(chorus&&bar>=8&&s===0)setSec('outro',t);
  }
  function setSec(name,t){sec=name;secAt=t;step=0;nextAt=t}
  function schedule(until){
    while(pending.length&&pending[0].at<=until){const c=pending.shift();c.fn(c.at)}
    if(sec==='off')return;
    while(nextAt<until){playStep(Math.max(0,nextAt+rnd(-.003,.003)),step);step++;nextAt=secAt+step*S16}}
  const later=(at,fn)=>{pending.push({at,fn});pending.sort((a,b)=>a.at-b.at)};

  /* ---------- story cues ---------- */
  const cues={
    orb(t){layer=1;pending=[];openWall(t,480,.3);setSec('orb',t)},
    wait(t){if(sec==='orb')sec='wait'},
    spiral(t,d={}){const dur=d.dur||3.9;sec='spiral';openWall(t,2600,dur);riser(t,dur-.08,.9);roll(t+dur-2,1.95)},
    chapter(t,d={}){const hit=t+(d.hit||.87);layer=Math.min(3,(d.n||0)+1);
      if(sec!=='spiral'){riser(t,hit-t-.07,.7);roll(t,hit-t-.05)}gap(hit,.07);sec='hold';   // the band drops out for the swell…
      later(hit,at=>{openWall(at,18000,.04);sub(at,.9);crash(at,.9);setSec('ch',at)})},   // …and comes back in on the hit
    page(t){const g=CH[chordNow].g;guitar(t,g[2+(Math.random()<.5?0:1)]+12,.55,true,Math.random()<.5?-1:1)},
    reveal(t,d={}){const hit=t+(d.hit||.87);riser(t,hit-t-.16,1);roll(t,hit-t-.1);openWall(t,900,hit-t-.1);gap(hit,.16);sec='hold';
      later(hit,at=>{openWall(at,18000,.03);sub(at,1);crash(at,1);setSec('chorus',at)})},
    close(t){if(sec==='ch')setSec('outro',t)},
    summary(t){if(sec==='outro'||sec==='chorus')sec='summary'},
    stop(t){sec='off';pending=[]},
  };
  function warm(){   // make every guitar note ahead of time, a few per tick, so no note is computed mid-song (slow phones)
    const todo=[];Object.values(CH).forEach(c=>c.g.forEach(m=>{todo.push([m,true],[m,false],[m+12,true])}));
    (function next(){for(let k=0;k<4&&todo.length;k++){const [m,mu]=todo.shift();ks(m,mu)}if(todo.length)setTimeout(next,0)})()}
  return {ctx,master,warm,cue(name,d,at){const t=at??ctx.currentTime+.03;(cues[name]||(()=>{}))(t,d||{})},schedule,get section(){return sec}};
}

/* ---------- the live player: one context made on the first tap, a look-ahead scheduler, a mute that's remembered ---------- */
let S=null,timer=0,muted=false,idle=true;   // idle: nothing to score yet (before the orb, or back on the start screen)
try{muted=localStorage.getItem('solstice-sound')==='off'}catch(e){}
const VOL=.6;   // under the story, not over it
const Music={
  start(){   // call from a tap (Begin, Watch the whole year): browsers only allow sound after one
    if(!S){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const ctx=new AC({latencyHint:'playback'});S=Score(ctx);S.warm();
      timer=setInterval(()=>{if(S.ctx.state==='running')S.schedule(S.ctx.currentTime+.25)},40)}
    if(S.ctx.state!=='running')S.ctx.resume();this.level()},
  cue(name,d){if(!S)return;if(name==='orb')idle=false;if(name==='stop')idle=true;S.cue(name,d);this.level()},
  level(){if(!S)return;const g=S.master.gain,t=S.ctx.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(muted||idle||document.hidden?0:VOL,t,idle?.4:.15)},
  get muted(){return muted},
  toggle(){muted=!muted;try{localStorage.setItem('solstice-sound',muted?'off':'on')}catch(e){}this.level();return muted},
  Score,
};
document.addEventListener('visibilitychange',()=>Music.level());   // silent while the tab is in the background
window.SolsticeMusic=Music;
})();

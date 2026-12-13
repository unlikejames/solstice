/* Solstice score: a lo-fi bed written in Web Audio, nothing downloaded, scored to the story.
   Sound: a warm electric piano (two-operator FM, tine on the attack, tremolo), a soft analog pad, a round sub bass,
   a dusty kick / rim / shaker kit with swing, vinyl crackle and tape wobble, all through one room reverb.
   Key of D major, 84 bpm. Progression IV–iii–ii–V (Gmaj9, F#m7, Em9, A13); the type reveal resolves Bm9 → Gmaj9 → A6 → Dmaj9.
   Story cues:  orb (soft pad on D) · wait (a slow bell arpeggio while a first recap is written) · spiral (a riser)
                chapter n (a swell into a hit on the band; the groove restarts on that hit and gains a layer per chapter)
                page (a quiet chord-tone pluck) · reveal (the groove drops out, the cadence lands home) · close · summary · stop
   The same engine renders offline (scripts/score-preview) so the arc can be heard without the app. */
(function(){
const BPM=84,BEAT=60/BPM,BAR=BEAT*4,S16=BEAT/4,SWING=.58;
const m2f=m=>440*Math.pow(2,(m-69)/12);
const CH={   // bass, voicing
  G:[43,[59,62,66,69]], Fs:[42,[57,61,64,69]], E:[40,[55,59,62,66]], A:[45,[55,61,66,71]],
  D:[38,[54,57,61,64]], B:[35,[57,62,66,73]], A6:[45,[54,57,61,66]], Dhi:[38,[57,61,64,69]] };
const LOOP=['G','Fs','E','A'];
const MOTIF=[[0,74],[3,73],[6,69],[8,71],[11,69],[14,66]];   // a small falling phrase, in 16ths over one bar (D5 C#5 A4 B4 A4 F#4)

function Score(ctx,{out}={}){
  const T=()=>ctx.currentTime;
  /* ---- the room and the tape ---- */
  const master=ctx.createGain();master.gain.value=0;
  const glue=ctx.createDynamicsCompressor();glue.threshold.value=-18;glue.ratio.value=3;glue.attack.value=.01;glue.release.value=.25;
  const warm=ctx.createBiquadFilter();warm.type='lowpass';warm.frequency.value=11000;warm.Q.value=.3;
  const wob=ctx.createDelay(.05);wob.delayTime.value=.012;const wl=ctx.createOscillator(),wg=ctx.createGain();wl.frequency.value=.32;wg.gain.value=.0011;wl.connect(wg).connect(wob.delayTime);wl.start();   // tape wow
  const sat=ctx.createWaveShaper();{const c=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;c[i]=Math.tanh(1.4*x)/Math.tanh(1.4)}sat.curve=c}
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=32;hp.Q.value=.6;
  master.connect(wob).connect(sat).connect(hp).connect(warm).connect(glue).connect(out||ctx.destination);
  const verb=ctx.createConvolver();{const n=ctx.sampleRate*2.8,b=ctx.createBuffer(2,n,ctx.sampleRate);
    for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++){const t=i/ctx.sampleRate;d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2.2)*(t<.012?t/.012:1)}}verb.buffer=b}
  const verbIn=ctx.createGain();verbIn.gain.value=1;const verbLP=ctx.createBiquadFilter();verbLP.type='lowpass';verbLP.frequency.value=5200;
  const verbOut=ctx.createGain();verbOut.gain.value=.55;const verbHP=ctx.createBiquadFilter();verbHP.type='highpass';verbHP.frequency.value=260;verbIn.connect(verbHP).connect(verbLP).connect(verb).connect(verbOut).connect(master);
  const duck=ctx.createGain();duck.connect(master);   // keys, pad and bass breathe with the kick
  const send=(node,amt)=>{const g=ctx.createGain();g.gain.value=amt;node.connect(g).connect(verbIn)};
  const bus=(dry,rev,toDuck=true)=>{const g=ctx.createGain();g.gain.value=dry;g.connect(toDuck?duck:master);send(g,rev);return g};
  const keysBus=bus(.9,.32),padBus=bus(.55,.5),bassBus=bus(.95,.02),drumBus=bus(.9,.08,false),bellBus=bus(.42,.6),fxBus=bus(.7,.45,false),tickBus=bus(.5,.35,false);
  const keysTone=ctx.createBiquadFilter();keysTone.type='lowpass';keysTone.frequency.value=3400;keysTone.Q.value=.4;keysTone.connect(keysBus);
  const padTone=ctx.createBiquadFilter();padTone.type='lowpass';padTone.frequency.value=700;padTone.Q.value=.7;const padHP=ctx.createBiquadFilter();padHP.type='highpass';padHP.frequency.value=170;padTone.connect(padHP).connect(padBus);
  const noiseBuf=(()=>{const n=ctx.sampleRate*2,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;return b})();
  const noise=(t,dur)=>{const s=ctx.createBufferSource();s.buffer=noiseBuf;s.loop=true;s.start(t,Math.random()*1.5);s.stop(t+dur+.05);return s};
  const env=(g,t,a,peak,d,sus,r,end)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setTargetAtTime(peak*sus,t+a,d);g.gain.setTargetAtTime(0,end,r)};

  /* ---- vinyl: hiss and the odd crackle, always there under the music ---- */
  const hiss=ctx.createBufferSource();hiss.buffer=noiseBuf;hiss.loop=true;const hf=ctx.createBiquadFilter();hf.type='bandpass';hf.frequency.value=3200;hf.Q.value=.5;
  const hg=ctx.createGain();hg.gain.value=.006;hiss.connect(hf).connect(hg).connect(master);hiss.start();
  function crackle(t){const s=ctx.createBufferSource();s.buffer=noiseBuf;const g=ctx.createGain(),f=ctx.createBiquadFilter();f.type='highpass';f.frequency.value=2000;
    g.gain.setValueAtTime(.05+Math.random()*.08,t);g.gain.exponentialRampToValueAtTime(.0001,t+.004+Math.random()*.006);s.connect(f).connect(g).connect(master);s.start(t,Math.random());s.stop(t+.02)}

  /* ---- instruments ---- */
  function epiano(t,m,vel,len){   // FM electric piano: body (1:1) plus a bright tine (14:1) that dies fast, with tremolo
    const f=m2f(m),car=ctx.createOscillator(),mod=ctx.createOscillator(),mi=ctx.createGain(),tine=ctx.createOscillator(),ti=ctx.createGain(),g=ctx.createGain(),pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
    car.frequency.value=f;mod.frequency.value=f;car.detune.value=(Math.random()-.5)*6;
    mi.gain.setValueAtTime(f*2.2*vel,t);mi.gain.exponentialRampToValueAtTime(f*.35,t+.9);mod.connect(mi).connect(car.frequency);
    tine.frequency.value=f*14;ti.gain.setValueAtTime(f*1.4*vel,t);ti.gain.exponentialRampToValueAtTime(1,t+.06);tine.connect(ti).connect(car.frequency);
    const peak=.17*vel*Math.pow(440/f,.25);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+.004);g.gain.setTargetAtTime(peak*.35,t+.004,.5);g.gain.setTargetAtTime(0,t+len,.18);
    const trem=ctx.createOscillator(),tg=ctx.createGain();trem.frequency.value=4.6;tg.gain.value=peak*.12;trem.connect(tg).connect(g.gain);
    if(pan){pan.pan.value=(m-62)/30;car.connect(g).connect(pan).connect(keysTone)}else car.connect(g).connect(keysTone);
    const e=t+len+1.2;[car,mod,tine,trem].forEach(o=>{o.start(t);o.stop(e)})}
  function chord(t,name,vel,len,strum=.012){const v=CH[name][1];v.forEach((m,i)=>epiano(t+i*strum*(1+Math.random()*.4),m,vel*(.85+Math.random()*.2),len))}
  function pad(t,name,len,level=1){   // three detuned saws per note, slow in and out
    CH[name][1].slice(0,3).concat([CH[name][0]+12]).forEach(m=>{const g=ctx.createGain();g.connect(padTone);env(g,t,1.4,.018*level,2,.8,.9,t+len);
      [-9,0,8].forEach(dt=>{const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=m2f(m);o.detune.value=dt;o.connect(g);o.start(t);o.stop(t+len+4)})})}
  function bass(t,m,len,vel=1){const o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=m2f(m);o2.type='triangle';o2.frequency.value=m2f(m);
    const g2=ctx.createGain();g2.gain.value=.25;o2.connect(g2).connect(g);o.connect(g).connect(bassBus);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.13*vel,t+.02);g.gain.setTargetAtTime(.09*vel,t+.02,.3);g.gain.setTargetAtTime(0,t+len,.06);o.start(t);o2.start(t);o.stop(t+len+.5);o2.stop(t+len+.5)}
  function kick(t,vel=1){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(125,t);o.frequency.exponentialRampToValueAtTime(52,t+.09);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.4*vel,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.3);o.connect(g).connect(drumBus);o.start(t);o.stop(t+.5);
    const c=noise(t,.02),cg=ctx.createGain(),cf=ctx.createBiquadFilter();cf.type='bandpass';cf.frequency.value=1800;cg.gain.setValueAtTime(.05*vel,t);cg.gain.exponentialRampToValueAtTime(.0001,t+.015);c.connect(cf).connect(cg).connect(drumBus);
    duck.gain.cancelScheduledValues(t);duck.gain.setValueAtTime(1,t);duck.gain.linearRampToValueAtTime(.62,t+.012);duck.gain.setTargetAtTime(1,t+.04,.11)}
  function rim(t,vel=1){const s=noise(t,.2),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='bandpass';f.frequency.value=1900;f.Q.value=1.2;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16*vel,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+.14);s.connect(f).connect(g).connect(drumBus);send(g,.25);
    const o=ctx.createOscillator(),og=ctx.createGain();o.frequency.value=330;og.gain.setValueAtTime(.06*vel,t);og.gain.exponentialRampToValueAtTime(.0001,t+.05);o.connect(og).connect(drumBus);o.start(t);o.stop(t+.08)}
  function shaker(t,vel=1){const s=noise(t,.08),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='highpass';f.frequency.value=6500;
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.05*vel,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.06);s.connect(f).connect(g).connect(drumBus)}
  function bell(t,m,vel=1,len=1.6){const f=m2f(m),o=ctx.createOscillator(),md=ctx.createOscillator(),mg=ctx.createGain(),g=ctx.createGain();
    o.frequency.value=f;md.frequency.value=f*3.5;mg.gain.setValueAtTime(f*1.2,t);mg.gain.exponentialRampToValueAtTime(f*.05,t+len);md.connect(mg).connect(o.frequency);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.06*vel,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(bellBus);[o,md].forEach(x=>{x.start(t);x.stop(t+len+.1)})}
  function riser(t,dur,peak=.12){const s=noise(t,dur),f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='bandpass';f.Q.value=2.5;
    f.frequency.setValueAtTime(260,t);f.frequency.exponentialRampToValueAtTime(7000,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+dur*.96);g.gain.linearRampToValueAtTime(0,t+dur+.02);
    s.connect(f).connect(g).connect(fxBus)}
  function swell(t,name,dur){   // a reversed-piano feeling: the chord fades up into the hit
    CH[name][1].forEach(m=>{const o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();o.type='triangle';o.frequency.value=m2f(m);o2.frequency.value=m2f(m+12);o2.detune.value=4;
      f.type='lowpass';f.frequency.setValueAtTime(400,t);f.frequency.exponentialRampToValueAtTime(3500,t+dur);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.03,t+dur);g.gain.linearRampToValueAtTime(0,t+dur+.03);o.connect(f);o2.connect(f);f.connect(g).connect(fxBus);[o,o2].forEach(x=>{x.start(t);x.stop(t+dur+.1)})})}
  function impact(t){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(80,t);o.frequency.exponentialRampToValueAtTime(42,t+.7);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.28,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+1);o.connect(g).connect(drumBus);o.start(t);o.stop(t+1.5);
    const s=noise(t,1.6),f=ctx.createBiquadFilter(),ng=ctx.createGain();f.type='highpass';f.frequency.value=3500;ng.gain.setValueAtTime(.06,t);ng.gain.exponentialRampToValueAtTime(.0001,t+1.5);s.connect(f).connect(ng).connect(fxBus)}

  /* ---- the arrangement: what plays in each section, one 16th step at a time ---- */
  let sec='off',secAt=0,layer=0,step=0,nextAt=0,schedTo=0,pending=[],lastChord='D';
  const swingAt=(base,i)=>base+i*S16+(i%2?(SWING-.5)*2*S16:0)+(Math.random()-.5)*.006;
  function barChord(bar){return sec==='close'||sec==='summary'?(bar%2?'G':'Dhi'):LOOP[bar%4]}
  function playStep(t,i){   // i counts 16ths from the section's start
    const bar=Math.floor(i/16),s=i%16,name=barChord(bar);if(s===0)lastChord=name;
    if(Math.random()<.05)crackle(t+Math.random()*S16);
    if(sec==='orb'||sec==='wait'||sec==='spiral'){
      if(i%32===0)pad(t,'D',BAR*2.1,sec==='spiral'?1.25:1);
      if(i%32===0)chord(t,'Dhi',.45,BAR*1.6,.05);
      if(sec==='wait'&&s%4===2){const v=CH.Dhi[1];bell(t,v[(i>>2)%4]+12,.5,2.2)}
      return}
    if(sec==='reveal'){   // the cadence: one chord per bar, then home, then a held breath
      const seq=['B','G','A6','D'];if(bar<4&&s===0){chord(t,seq[bar],bar===3?1:.85,BAR*(bar===3?3:1.05),.03);bass(t,CH[seq[bar]][0],BAR*(bar===3?1.6:.95),.8);pad(t,seq[bar],BAR*(bar===3?3:1.1),1.2);lastChord=seq[bar]}
      if(bar===3&&s===0)[74,78,81,86].forEach((m,k)=>bell(t+.18*k,m,.7,3));
      if(bar>=6&&s===0){layer=1;setSec('close',t)}
      return}
    if(sec==='hold')return;   // the beat drops out under the reveal's swell
    const lv=sec==='summary'?.6:sec==='close'?.8:1;
    // drums: a laid-back boom-bap, kick 1 and the 'and' of 2, rim on 2 and 4
    const lift=sec==='ch'?[.78,.78,.9,1][layer]:1;
    if(s===0||(s===7&&layer>=2)||(s===10&&bar%2===1))kick(t,(s===0?1:.75)*lv*lift);
    if(s===4||s===12)rim(t,.9*lv);
    if(layer>=2&&s%2===0)shaker(t,(s%4===0?.6:1)*lv);
    // keys: a chord on 1, pushed comps on the 'and' of 2 and on 4-and
    if(s===0)chord(t,name,.8*lv*lift,BEAT*1.3);if(s===6)chord(t,name,.55*lv*lift,BEAT*.6,.008);if(s===14&&bar%2===0)chord(t,name,.45*lv,BEAT*.5,.008);
    if(s===0)pad(t,name,BAR*1.05,.9*lv);
    // bass: root on 1, a push on the 'and' of 2, a fifth or approach note late in the bar once the second chapter is in
    const r=CH[name][0];if(layer>=2||sec!=='ch'){if(s===0)bass(t,r,BEAT*1.4,lv);if(s===6)bass(t,r,BEAT*.4,.7*lv)}if(layer>=2&&s===11)bass(t,r+7,BEAT*.35,.6*lv);if(layer>=2&&s===14)bass(t,r+(bar%4===3?-2:12),BEAT*.3,.55*lv);
    // the third chapter sings a little phrase every other bar
    if(layer>=3&&bar%2===1)MOTIF.forEach(([at,m])=>{if(at===s)bell(t,m,.75*lv,1.8)});
  }
  function setSec(name,t){sec=name;secAt=t;step=0;nextAt=t}
  function schedule(until){
    while(pending.length&&pending[0].at<=until){const c=pending.shift();c.fn(c.at)}
    if(sec==='off'){schedTo=until;return}
    while(nextAt<until){const at=Math.max(secAt,swingAt(secAt,step));playStep(at,step);step++;nextAt=secAt+step*S16}
    schedTo=until}
  const later=(at,fn)=>{pending.push({at,fn});pending.sort((a,b)=>a.at-b.at)};

  /* ---- story cues ---- */
  const cues={
    orb(t){if(sec==='off'||sec==='close'||sec==='summary'||layer){layer=0;setSec('orb',t)}},
    wait(t){if(sec==='orb')sec='wait'},
    spiral(t,d={}){const dur=d.dur||3.9;sec='spiral';riser(t,dur,.14);swell(t+dur-1.6,'G',1.6)},
    chapter(t,d={}){   // the band: a swell up to the hit, and the groove starts on the hit
      const hit=t+(d.hit||.85);layer=Math.min(3,(d.n||0)+1);
      if(sec!=='spiral'){riser(t,hit-t,.07);swell(t,'G',hit-t)}
      later(hit,at=>{impact(at);setSec('ch',at)})},
    page(t){const v=CH[lastChord][1];epiano(t,v[2+Math.floor(Math.random()*2)]+12,.32,.25)},
    reveal(t,d={}){const hit=t+(d.hit||.85);riser(t,hit-t,.06);swell(t,'B',hit-t);sec='hold';later(hit,at=>{impact(at);setSec('reveal',at)})},
    close(t){if(sec!=='close'&&sec!=='reveal'){layer=1;setSec('close',t)}},
    summary(t){if(sec==='close'||sec==='reveal'||sec==='hold')sec='summary'},
    stop(t){sec='off';pending=[]},
  };
  return {ctx,master,cue(name,d,at){const t=at??T()+.03;(cues[name]||(()=>{}))(t,d||{})},schedule,
    get section(){return sec}};
}

/* ---- the live player: one context made on the first tap, a look-ahead scheduler, a mute that's remembered ---- */
let S=null,timer=0,muted=false,idle=true;   // idle: nothing to score yet (before the orb, or back on the start screen)try{muted=localStorage.getItem('solstice-sound')==='off'}catch(e){}
const VOL=.6;   // a bed under the story, not a song over it
const Music={
  start(){   // call from a tap (Begin, Watch the whole year): browsers only allow sound after one
    if(!S){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const ctx=new AC({latencyHint:'playback'});S=Score(ctx);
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

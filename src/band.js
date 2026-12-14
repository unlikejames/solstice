/* Striped band: 8 equal stripes (light -> dark), built the way concentric corners are built.
   Offset-curve rule: a stripe at distance d from the centre line bends with radius (R - d), and pinches to a point
   when d reaches R. So the centre line is made only of straight runs and circular arcs, every arc with
   R = halfWidth + INNER_MIN. Every stripe in a bend is then a concentric arc sharing one centre, and the innermost
   one never gets a radius below INNER_MIN, the same idea as Apple's concentric(minimum:) corners.
   Motion comes from flexing the arc angles and run lengths over time, which keeps every bend a true arc. */
const BAND_PALETTES={
  green: ['#ddf979','#cfed68','#b8e24e','#93cd3c','#71ba49','#4aa64a','#2cSTAGE_H0','#0b5b2e'],   // measured from the reference
  blue:  ['#d6f3ff','#b4e6ff','#86d3ff','#52b8ff','#2f96f5','#1d72e0','#1452b8','#0b3580'],
  yellow:['#fff6b0','#ffee86','#ffe35a','#ffd42e','#ffc01a','#f2a30f','#d4810a','#a85e05'],
  purple:['#efe0ff','#ddc2ff','#c59cff','#a874ff','#8c55f5','#7038e0','#5424b8','#381582'],
  red:   ['#ffe1e1','#ffbdbd','#ff8f8f','#ff5a5f','#f5303d','#d81b2c','#ab0f20','#760615'],
  silver:['#ffffff','#eef1f4','#d9dee3','#bcc3cb','#9aa2ab','#7b838c','#5d656e','#3e454d'],
  cyan:  ['#e2fdff','#b6f7ff','#7befff','#3fe3fb','#12cdea','#04abc9','#06869f','#065f72']
};
const cubicBezier=(x1,y1,x2,y2)=>{const f=(t,a,b)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t;
  return x=>{if(x<=0)return 0;if(x>=1)return 1;let lo=0,hi=1;for(let i=0;i<22;i++){const m=(lo+hi)/2;f(m,x1,x2)<x?lo=m:hi=m}return f((lo+hi)/2,y1,y2)}};
const EASE_DRAW=cubicBezier(.65,0,.35,1);
const EASE_ENTER=cubicBezier(.22,1,.36,1);   // fast start: the band is on screen from the first frames
function riveElasticOut(t,amplitude=1,period=.5){              // rive-cpp ElasticEase::easeOut
  const s=amplitude<1?period/4:period/(2*Math.PI)*Math.asin(1/amplitude);
  return amplitude*Math.pow(2,-10*t)*Math.sin((t-s)*2*Math.PI/period)+1;}

const DEG=Math.PI/180;
const INNER=.7;                                    // innermost stripe's bend radius, as a share of band width (was .42: too tight)
/* Shapes as turtle moves: ['L',length] straight, ['A',degrees] arc (+ turns right on screen, - turns left).
   Each is a function of time so the band flexes while staying made of true arcs. */
const BAND_SHAPES={
  // start screen: rises from bottom-left, rolls over a hump, dips, rolls back and exits bottom-right
  dance:(t,i=0)=>({x:-70,y:660,heading:-62+5*Math.sin(t*.43),moves:[['L',70+18*Math.sin(t*.61)],['A',170+12*Math.sin(t*.53+.8)],['L',40+22*Math.sin(t*.47+2)],['A',-125-15*Math.sin(t*.58+1.6)],['L',600]]}),
  // transitions: one long S that sweeps across and covers the screen
  sweep:t=>({x:-240,y:980,heading:-62,moves:[['L',260],['A',150+10*Math.sin(t*1.3)],['L',120],['A',-150-10*Math.sin(t*1.1+1)],['L',900]]})
};
const BAND_MIRROR={green:[1,1],blue:[-1,1],purple:[1,1],yellow:[1,-1]};   // the chapter sweeps rise from the bottom, alternating left and right; the yellow one before "You were" comes down from the top

function makeRibbon(canvas){
  const W=390,H=STAGE_H,ctx=canvas.getContext('2d');
  const d=Math.min(devicePixelRatio||1,2);canvas.width=W*d;canvas.height=H*d;ctx.setTransform(d,0,0,d,0,0);
  /* walk the moves, sampling every STEP px; normals are exact (from the heading), not estimated */
  function build(shape,R,mx,my){
    const STEP=2.5;let x=shape.x,y=shape.y,a=shape.heading*DEG;const P=[],N=[];
    const push=()=>{P.push([x,y]);N.push([-Math.sin(a),Math.cos(a)])};push();
    for(const [k,v] of shape.moves){
      if(k==='L'){const n=Math.max(1,Math.round(v/STEP)),s=v/n;for(let i=0;i<n;i++){x+=Math.cos(a)*s;y+=Math.sin(a)*s;push()}}
      else{const turn=v*DEG,len=Math.abs(turn)*R,n=Math.max(2,Math.round(len/STEP)),da=turn/n,sgn=Math.sign(turn);
        const cx=x-Math.sin(a)*R*sgn,cy=y+Math.cos(a)*R*sgn;               // arc centre on the inside of the turn
        for(let i=0;i<n;i++){a+=da;x=cx+Math.sin(a)*R*sgn;y=cy-Math.cos(a)*R*sgn;push()}}
    }
    // mirror around the screen centre for the other colourways (normals mirror too)
    return{P:P.map(([px,py])=>[mx<0?W-px:px,my<0?H-py:py]),N:N.map(([nx,ny])=>[nx*mx,ny*my])};
  }
  function draw(name,p,time,o={}){
    if(!o.keep)ctx.clearRect(0,0,W,H);
    const pal=BAND_PALETTES[name],n=pal.length,width=o.width||W*.6,half=width/2,sw=width/n;
    const R=half+(o.innerMin??width*INNER);                      // innermost stripe keeps a radius of at least innerMin
    const [mx,my]=o.mirror||BAND_MIRROR[name]||[1,1];
    const {P,N}=build(typeof o.shape==='function'?o.shape(time):BAND_SHAPES[o.shape||'sweep'](time,o.index||0),R,mx,my);
    const hl=o.hold??.38;                                           // hold .5 = the whole visible path is drawn before it starts to leave
    const end=o.trim?o.trim[1]:(o.easeIn||EASE_DRAW)(Math.min(1,p/(1-hl))),start=o.trim?o.trim[0]:EASE_DRAW(Math.max(0,(p-hl)/(1-hl)));
    if(end<=start)return;
    const [ra,rb2]=o.range||[0,1];                                  // map the draw-on/off onto the visible part of the path
    const i0=Math.floor((ra+start*(rb2-ra))*(P.length-1)),i1=Math.ceil((ra+end*(rb2-ra))*(P.length-1));
    ctx.lineJoin='round';ctx.lineCap='butt';
    // mirrored copies flip which side is "inside"; keep light on the same visual side as the green original
    const flip=(mx*my<0)?-1:1;
    // Draw in sections, split every ~200 deg of turning, each section complete (stripes + gloss) before the next,
    // so where a loop crosses itself the later pass lies wholly on top instead of the stripes interleaving.
    const segs=[];let a=i0,turn=0;
    for(let i=i0+1;i<=i1;i++){const [x0,y0]=N[i-1],[x1,y1]=N[i];turn+=Math.abs(Math.atan2(x0*y1-y0*x1,x0*x1+y0*y1));
      if(turn>200*DEG){segs.push([a,i]);a=i;turn=0}}
    segs.push([a,i1]);
    for(const [sa,sb] of segs){
      for(let k=n-1;k>=0;k--){const off=((n-1)/2-k)*sw*flip;ctx.strokeStyle=pal[k];ctx.lineWidth=sw+1.2;path(P,N,Math.max(i0,sa-3),sb,off);ctx.stroke()}   // opaque stripes overlap the previous section by 3 samples: no hairline seam
      gloss(P,N,Math.max(i0,sa-3),sb,width,sw,flip);   // same overlap, so the edge highlight carries on unbroken
    }
    if(!o.noShimmer)shimmer(P,N,i0,i1,width,time);
  }
  /* Glass shine, same recipe as the spiral's glass cards (libraries.dev shimmer: 2000ms linear,
     transparent 40% -> #f5f5f5 50% -> transparent 60%), laid along the band, plus a glossy lit edge
     and a soft shade on the far edge so it reads as a curved glass strip. Painted 'source-atop' so it stays on the band. */
  const path=(P,N,i0,i1,off)=>{ctx.beginPath();for(let i=i0;i<=i1;i++){const x=P[i][0]+N[i][0]*off,y=P[i][1]+N[i][1]*off;i===i0?ctx.moveTo(x,y):ctx.lineTo(x,y)}};
  function gloss(P,N,i0,i1,width,sw,flip){
    ctx.save();ctx.lineJoin='round';ctx.lineCap='butt';const half=width/2;
    path(P,N,i0,i1,(half-sw*.55)*flip);ctx.strokeStyle='rgba(255,255,255,.34)';ctx.lineWidth=sw*.45;ctx.stroke();
    path(P,N,i0,i1,(half-sw*1.4)*flip);ctx.strokeStyle='rgba(255,255,255,.12)';ctx.lineWidth=sw*1.2;ctx.stroke();
    path(P,N,i0,i1,-(half-sw*.5)*flip);ctx.strokeStyle='rgba(0,0,0,.18)';ctx.lineWidth=sw;ctx.stroke();
    ctx.restore()}
  function shimmer(P,N,i0,i1,width,time){
    ctx.save();ctx.globalCompositeOperation='source-atop';ctx.lineJoin='round';ctx.lineCap='butt';
    // shimmer travels along this band's own length (so every band always gets it): a glint centred on point Q,
    // its gradient laid along the tangent at Q, stroked over a short stretch of the band only (one stroke, no seams).
    // Stops follow the libraries.dev shimmer (transparent -> #f5f5f5 -> transparent); 320px/s along the band.
    // only over the part of the band that is on screen, so the glint is never spent off-screen
    const inView=i=>P[i][0]>-20&&P[i][0]<W+20&&P[i][1]>-20&&P[i][1]<H+20;
    while(i0<i1&&!inView(i0))i0++;while(i1>i0&&!inView(i1))i1--;
    const STEP=2.5,Lg=150,nL=Math.round(Lg/STEP),len=i1-i0;
    if(len>4){const cyc=len+nL,q=i0-nL/2+((time*320/STEP)%cyc);
      const qa=Math.max(i0,Math.floor(q-nL/2)),qb=Math.min(i1,Math.ceil(q+nL/2));
      if(qb-qa>2){const qi=Math.max(i0,Math.min(i1,Math.round(q))),[nx,ny]=N[qi],tx=ny,ty=-nx,[qx,qy]=P[qi];
        const g=ctx.createLinearGradient(qx-tx*Lg/2,qy-ty*Lg/2,qx+tx*Lg/2,qy+ty*Lg/2);
        g.addColorStop(0,'rgba(245,245,245,0)');g.addColorStop(.3,'rgba(245,245,245,0)');g.addColorStop(.5,'rgba(245,245,245,.5)');g.addColorStop(.7,'rgba(245,245,245,0)');g.addColorStop(1,'rgba(245,245,245,0)');
        path(P,N,qa,qb,0);ctx.strokeStyle=g;ctx.lineWidth=width+1;ctx.stroke()}}
    ctx.restore();
  }
  return{draw};
}
function playRibbon(rb,canvas,name,onSwap,onDone,timeScale=()=>1,rev=false){   // rev: the same sweep played backwards (going back)
  const DUR=1.9;let t0=null,swapped=false;canvas.style.display='block';
  // the sweep starts off-screen: map the draw-on/off to the part you can see, so the band appears on the very first frame
  const W=390,H=STAGE_H,w=W*.5,m=w*.5,C=walkCentre(BAND_SHAPES.sweep(0),w/2+w*INNER),on=([x,y])=>x>-m&&x<W+m&&y>-m&&y<H+m;
  let a=C.findIndex(on),z=C.length-1;while(z>0&&!on(C[z]))z--;const range=[Math.max(0,(a-2)/(C.length-1)),Math.min(1,(z+2)/(C.length-1))];
  function f(now){if(t0===null)t0=now;const t=(now-t0)/1000*timeScale(),q=Math.min(1,t/DUR),p=rev?1-q:q;
    rb.draw(name,p,t,{shape:'sweep',width:390*.5,range,easeIn:EASE_ENTER});   // narrower with the rounder inner bend keeps the arcs on screen; drawn over its on-screen part only
    if(!swapped&&q>=(rev?.54:.46)){swapped=true;onSwap&&onSwap()}   // the swap happens where the band covers the screen, either way
    if(q<1)requestAnimationFrame(f);else{canvas.style.display='none';onDone&&onDone()}}
  requestAnimationFrame(f);
}
/* Start screen: the band stays whole and keeps flexing */
function danceRibbon(canvas,name,path,timeScale=()=>1){
  const rb=makeRibbon(canvas);let t=0,last=0;
  (function f(now){if(!isOn()){last=now;requestAnimationFrame(f);return}
    const dt=Math.min((now-(last||now))/1000,.05)*timeScale();last=now;t+=dt;
    rb.draw(name,1,t,{shape:'dance',width:390*.34,trim:[0,1],mirror:[1,1]});
    requestAnimationFrame(f)})(0);
}

/* Start screen with all four colourways: four slimmer bands, each on its own phase, so they weave past each other */
BAND_SHAPES.many=(t,i)=>{const ph=i*1.9;return{x:-170+i*78+10*Math.sin(t*.5+ph),y:800-i*6,heading:-62+6*Math.sin(t*.43+ph),moves:[
  ['L',200+30*Math.sin(t*.61+ph)],['A',165+18*Math.sin(t*.53+.8+ph)],['L',50+30*Math.sin(t*.47+2+ph)],['A',-130-18*Math.sin(t*.58+1.6+ph)],['L',700]]}};
function danceBands(canvas,names,timeScale=()=>1){
  const rb=makeRibbon(canvas);let t=0,last=0;
  (function f(now){if(!isOn()){last=now;requestAnimationFrame(f);return}
    const dt=Math.min((now-(last||now))/1000,.05)*timeScale();last=now;t+=dt;
    names.forEach((name,i)=>rb.draw(name,1,t,{shape:'many',index:i,width:390*.2,trim:[0,1],mirror:[1,1],keep:i>0}));
    requestAnimationFrame(f)})(0);
}

/* Start screen: one band at a time, each a new random curve (S, U, C, spring, wave, loop) from a random edge,
   always below the headline. Every curve is still straight runs + concentric arcs, so all bends stay round. */
const BAND_TEMPLATES={
  S:     j=>[['L',60+j()*60],['A',150+j()*30],['L',20+j()*50],['A',-150-j()*30],['L',900]],
  U:     j=>[['L',80+j()*60],['A',180],['L',900]],
  C:     j=>[['L',40+j()*40],['A',-210-j()*30],['L',900]],
  spring:j=>[['L',30+j()*30],['A',180],['A',-180],['A',180],['A',-180],['L',900]],
  wave:  j=>[['L',30+j()*40],['A',90],['A',-180],['A',180],['A',-90],['L',900]],
  loop:  j=>[['L',90+j()*50],['A',320+j()*20],['L',900]]
};
/* Across-the-screen curves (written heading right; mirrored for right-to-left) */
const ACROSS_TEMPLATES={
  S:     j=>[['A',60+j()*20],['L',40+j()*60],['A',-120-j()*30],['L',40+j()*60],['A',60+j()*20],['L',900]],
  wave:  j=>{const a=45+j()*20;return[['A',a],['A',-2*a],['A',2*a],['A',-2*a],['A',a],['L',900]]},
  arch:  j=>[['A',-50-j()*15],['L',80+j()*80],['A',100+j()*30],['L',60+j()*80],['A',-50-j()*15],['L',900]],
  loop:  j=>[['L',60+j()*90],['A',-360],['L',900]],
  spring:j=>[['A',70],['A',-140],['A',140],['A',-140],['A',140],['A',-70],['L',900]],
  dip:   j=>[['A',40+j()*20],['L',60+j()*60],['A',-80-j()*40],['L',900]]
};
const HEADLINE_FLOOR=392;                           // bands stay below "Your year, in three chapters."
function walkCentre(shape,R){const P=[];let x=shape.x,y=shape.y,a=shape.heading*DEG;P.push([x,y]);
  for(const [k,v] of shape.moves){if(k==='L'){const n=Math.max(1,Math.round(v/8)),s=v/n;for(let i=0;i<n;i++){x+=Math.cos(a)*s;y+=Math.sin(a)*s;P.push([x,y])}}
    else{const t=v*DEG,n=Math.max(2,Math.round(Math.abs(t)*R/8)),da=t/n,sg=Math.sign(t),cx=x-Math.sin(a)*R*sg,cy=y+Math.cos(a)*R*sg;
      for(let i=0;i<n;i++){a+=da;x=cx+Math.sin(a)*R*sg;y=cy-Math.cos(a)*R*sg;P.push([x,y])}}}
  return P}
function randomBand(width,forceEdge){
  const R=width/2+width*INNER,names=Object.keys(BAND_TEMPLATES);
  const order=names.slice().sort(()=>Math.random()-.5);              // pick a curve type first, then find a place it fits
  for(let tries=0;tries<order.length*80;tries++){
    const seed=Math.random,j=()=>seed(),tpl=order[Math.floor(tries/80)];
    const edge=forceEdge??Math.floor(seed()*3);let x,y,h;                          // 0 bottom, 1 left, 2 right
    if(edge===0){x=40+seed()*310;y=STAGE_H+width;h=-90+(seed()-.5)*70}
    else if(edge===1){x=-width;y=HEADLINE_FLOOR+width+seed()*(STAGE_H-HEADLINE_FLOOR-width);h=(seed()-.5)*80}
    else{x=390+width;y=HEADLINE_FLOOR+width+seed()*(STAGE_H-HEADLINE_FLOOR-width);h=180+(seed()-.5)*80}
    const moves=BAND_TEMPLATES[tpl](j),flip=seed()<.5?1:-1;
    const shape={x,y,heading:h,moves:moves.map(([k,v])=>k==='A'?[k,v*flip]:[k,v])};
    const P=walkCentre(shape,R);let ok=true,seen=0;
    for(const [px,py] of P){const on=px>-40&&px<430&&py<(STAGE_H+40);if(on){if(px>0&&px<390&&py+width/2<STAGE_H)seen++;if(py-width/2<HEADLINE_FLOOR){ok=false;break}}}
    if(ok&&seen>45)return{shape,tpl,phase:seed()*6};
  }
  return null}
function acrossBand(width){
  const R=width/2+width*INNER,names=Object.keys(ACROSS_TEMPLATES),order=names.slice().sort(()=>Math.random()-.5);
  for(let tries=0;tries<order.length*80;tries++){
    const seed=Math.random,j=()=>seed(),tpl=order[Math.floor(tries/80)],fromRight=seed()<.5,flip=seed()<.5?1:-1;
    const y=HEADLINE_FLOOR+width*.8+seed()*(STAGE_H-HEADLINE_FLOOR-width*.8),h=(seed()-.5)*30;
    let shape={x:-width,y,heading:h,moves:ACROSS_TEMPLATES[tpl](j).map(([k,v])=>k==='A'?[k,v*flip]:[k,v])};
    if(fromRight)shape={x:390+width,y,heading:180-h,moves:shape.moves.map(([k,v])=>k==='A'?[k,-v]:[k,v])};
    const P=walkCentre(shape,R);let ok=true,seen=0,crossed=false;
    for(const [px,py] of P){const on=px>-40&&px<430&&py<(STAGE_H+40);if(on){if(px>width*.2&&px<390-width*.2&&py+width/2<STAGE_H)seen++;if(py-width/2<HEADLINE_FLOOR){ok=false;break}}
      if(fromRight?px<-width*.5:px>390+width*.5)crossed=true}
    if(ok&&crossed&&seen>45)return{shape,tpl:'across-'+tpl,phase:seed()*6};
  }
  return null}
function cycleBands(canvas,names,timeScale=()=>1,isOn=()=>true){   // isOn: draw only while the screen is showing
  const rb=makeRibbon(canvas),ctx=canvas.getContext('2d'),DUR=3.2,GAP=.3,HOLD=.5;let t=0,last=0,band=null,ci=0;
  function next(fromBottom){const width=390*(.26+Math.random()*.12);const r=fromBottom?(randomBand(width,0)||randomBand(width)):((Math.random()<.75?acrossBand(width):null)||randomBand(width));if(!r)return null;
    // colour: not one already on screen, and never a pair (this colour over the last one) we've shown recently
    const prev=live.length?live[live.length-1].name:null,busy=new Set(live.map(b=>b.name));
    let pool=names.filter(n=>!busy.has(n)&&!recentPairs.includes(prev+'>'+n)&&!recentPairs.includes(n+'>'+prev));
    if(!pool.length)pool=names.filter(n=>!busy.has(n));if(!pool.length)pool=names.slice();
    const pick=pool[Math.floor(Math.random()*pool.length)];ci=names.indexOf(pick);
    if(prev){recentPairs.push(prev+'>'+pick);if(recentPairs.length>12)recentPairs.shift()}
    const base=r.shape,R=width/2+width*INNER,C=walkCentre(base,R),m=width*.6;
    let a=C.findIndex(([x,y])=>x>-m&&x<390+m&&y>-m&&y<STAGE_H+m),z=C.length-1;while(z>0&&!(C[z][0]>-m&&C[z][0]<390+m&&C[z][1]>-m&&C[z][1]<STAGE_H+m))z--;
    const range=[Math.max(0,(a-2)/(C.length-1)),Math.min(1,(z+2)/(C.length-1))];
    return{name:names[ci],width,range,shape:tt=>({x:base.x,y:base.y,heading:base.heading+3*Math.sin(tt*1.1+r.phase),
      moves:base.moves.map(([k,v],i)=>k==='A'?[k,v+Math.sign(v)*6*Math.sin(tt*1.3+i+r.phase)]:[k,v])})}}
  // overlapping: the next band starts drawing in before the current one has left, and is drawn on top of it
  const OVERLAP=.25;const live=[],recentPairs=[];   // next band starts when the current one's head is halfway along its on-screen path (with hold .5: EASE_DRAW(p/.5)=.5 at p=.25)
  /* rise(): start over with a fresh band coming up from the bottom edge (a page arriving).
     sink(done): run time backwards, faster, so every band on screen draws itself back out the way it came (a page
     leaving backwards); no new bands start, and done() is called when the last one is gone. */
  let fresh=false,back=0,onGone=null;
  (function f(now){if(!isOn()&&!back){last=now;requestAnimationFrame(f);return}
    const dt=Math.min((now-(last||now))/1000,.05)*timeScale();last=now;
    if(back){t-=dt*back;for(const bd of live)if(t<bd.t0)bd.gone=true;for(let i=live.length-1;i>=0;i--)if(live[i].gone)live.splice(i,1);
      if(!live.length){back=0;const g=onGone;onGone=null;ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.restore();g&&g();requestAnimationFrame(f);return}}
    else{t+=dt;
    const newest=live[live.length-1];
    if(fresh||!newest||(t-newest.t0)/DUR>=OVERLAP){const nb=next(fresh);if(nb){nb.t0=t;nb.fast=fresh;live.push(nb)}fresh=false}
    while(live.length&&(t-live[0].t0)/DUR>=1)live.shift()}
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.restore();
    for(const bd of live){const lt=t-bd.t0;rb.draw(bd.name,Math.max(0,Math.min(1,lt/DUR)),lt,{shape:bd.shape,width:bd.width,range:bd.range,hold:HOLD,mirror:[1,1],keep:true,easeIn:bd.fast?EASE_ENTER:undefined})}   // the band a page arrives with is on screen from its first frames   // oldest first, newest on top
    requestAnimationFrame(f)})(0);
  return{rise(){back=0;onGone=null;live.length=0;fresh=true},
    sink(done,speed=2.6){if(!live.length){done&&done();return}back=speed;onGone=done}};
}

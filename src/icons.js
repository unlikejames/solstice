/* =====================================================================
   Chapter icons: paper plane (Shipped), open book (Read), chess knight (Learned).
   Style taken from the dissolving-particle references:
   - objects made of fine stippled points, lit by two lights:
     an ultramarine key (#4462dd, navy #203a86 in shade) and a coral/red-orange rim from the other side
     (#f06e57, hot core #e26242), pink-violet (#d786c3) where they overlap, greenish near-black in the deepest shade;
   - the lower part and the rim come apart into dust that drifts down and away, thinning out;
   - a few points smear into vertical streaks (the building references);
   - film grain on everything.
   On our dark page the lit sides glow and the shade sinks into the dark.
   One WebGL canvas is shared and moved into whichever chapter opener is showing.
   ===================================================================== */
const SolsticeIcons=(()=>{
  // ---------- geometry: every point is x,y,z, nx,ny,nz, h (0 bottom..1 top), seed, group ----------
  // group 0: solid (back-facing points hidden) · 2: thin sheet (lit from either side) · 1: the page that turns (posed in the shader)
  let rnd=1;const R=()=>{rnd=(rnd*16807)%2147483647;return (rnd-1)/2147483646};
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    nrm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]};
  function Cloud(){this.a=[]}
  Cloud.prototype.push=function(p,n,g){this.a.push(p[0],p[1],p[2],n[0],n[1],n[2],0,R(),g)};
  Cloud.prototype.tri=function(A,B,C,density,g=2){const n=nrm(cross(sub(B,A),sub(C,A))),area=Math.hypot(...cross(sub(B,A),sub(C,A)))/2,k=Math.round(area*density);
    for(let i=0;i<k;i++){let u=R(),v=R();if(u+v>1){u=1-u;v=1-v}this.push([A[0]+(B[0]-A[0])*u+(C[0]-A[0])*v,A[1]+(B[1]-A[1])*u+(C[1]-A[1])*v,A[2]+(B[2]-A[2])*u+(C[2]-A[2])*v],n,g)}};
  Cloud.prototype.done=function(){const a=this.a;let lo=1e9,hi=-1e9;for(let i=1;i<a.length;i+=9)if(a[i+7]!==1){lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i])}
    for(let i=0;i<a.length;i+=9)a[i+6]=a[i+8]===1?.85:(a[i+1]-lo)/(hi-lo||1);return new Float32Array(a)};
  const rotY=(p,t)=>[p[0]*Math.cos(t)+p[2]*Math.sin(t),p[1],-p[0]*Math.sin(t)+p[2]*Math.cos(t)],
        rotZ=(p,t)=>[p[0]*Math.cos(t)-p[1]*Math.sin(t),p[0]*Math.sin(t)+p[1]*Math.cos(t),p[2]],
        rotX=(p,t)=>[p[0],p[1]*Math.cos(t)-p[2]*Math.sin(t),p[1]*Math.sin(t)+p[2]*Math.cos(t)];

  // Paper plane: a folded dart. Each wing has an inner and an outer panel so the fold catches the light differently.
  function plane(){rnd=11;const c=new Cloud(),D=9000;
    const N=[0,0,1.2],T=[0,0,-.8],K=[0,-.42,-.8],ML=[-.3,.14,-.8],L=[-.78,.46,-.8],MR=[.3,.14,-.8],Rt=[.78,.46,-.8];   // wings folded up into a V
    const pose=p=>rotX(rotZ(rotY(p,1.3),.3),.3);           // nose climbs to the upper right; tipped so the wings face us
    const t=(A,B,C,d)=>c.tri(pose(A),pose(B),pose(C),d);
    t(N,ML,T,D);t(N,L,ML,D);t(N,T,MR,D);t(N,MR,Rt,D);t(N,K,T,D*.9);
    return c.done()}

  // Open book: two curved page blocks on a cover, page lines on the edges, and one page that keeps turning.
  function book(){rnd=23;const c=new Cloud(),Z=.72,top=u=>.07+.2*Math.sin(Math.min(u*1.55,1)*Math.PI/2)-.04*u,dTop=u=>{const e=.002;return (top(u+e)-top(u-e))/(2*e)};
    for(const s of [-1,1]){
      for(let i=0;i<15000;i++){const u=R(),z=(R()*2-1)*Z;c.push([s*u,top(u),z],nrm([-s*dTop(u),1,0]),0)}            // page surface
      for(let i=0;i<5200;i++){const u=R(),k=Math.floor(R()*16)/16+R()*.012;c.push([s*u,top(u)*k+.012,Z],[0,0,1],0)}     // front edge: page lines
      for(let i=0;i<2600;i++){const k=Math.floor(R()*16)/16+R()*.012,z=(R()*2-1)*Z;c.push([s,top(1)*k+.012,z],[s,0,0],0)} // fore-edge
      for(let i=0;i<5000;i++){const x=s*R()*1.06,z=(R()*2-1)*(Z+.05);c.push([x,-.01,z],[0,-1,0],0)}                       // cover underside
      for(let i=0;i<1400;i++){const x=s*R()*1.06;c.push([x,-.01+R()*.03,Z+.05],[0,0,1],0)}                               // cover edge
    }
    for(let i=0;i<9000;i++){const u=R(),v=(R()*2-1)*(Z-.03);c.push([u,0,v],[0,1,0],1)}                                   // the turning page (posed in the shader)
    return c.done()}

  // Chess knight: a turned base (lathe) and an inflated horse-head silhouette, with an eye, nostril and mane grooves.
  function knight(){rnd=37;const c=new Cloud();
    const prof=[[0,.56],[.05,.57],[.09,.53],[.13,.53],[.17,.48],[.24,.47],[.28,.5],[.32,.44],[.42,.37],[.55,.33],[.62,.35],[.67,.41],[.72,.41],[.77,.35]];
    const segs=[];let tot=0;for(let i=0;i<prof.length-1;i++){const [y0,r0]=prof[i],[y1,r1]=prof[i+1],w=Math.hypot(y1-y0,r1-r0)*(r0+r1);segs.push([y0,r0,y1,r1,w]);tot+=w}
    for(let i=0;i<17000;i++){let q=R()*tot,s=segs[0];for(const g of segs){if(q<g[4]){s=g;break}q-=g[4]}
      const k=R(),y=s[0]+(s[2]-s[0])*k,r=s[1]+(s[3]-s[1])*k,ph=R()*Math.PI*2,dy=s[2]-s[0],dr=s[3]-s[1],l=Math.hypot(dy,dr),nr=dy/l,ny=-dr/l;
      c.push([r*Math.cos(ph),y,r*Math.sin(ph)],[nr*Math.cos(ph),ny,nr*Math.sin(ph)],0)}
    for(let i=0;i<2200;i++){const r=Math.sqrt(R())*.35,ph=R()*Math.PI*2;c.push([r*Math.cos(ph),.77,r*Math.sin(ph)],[0,1,0],0)}
    // head outline, facing left
    const P=[[.33,.76],[.41,.98],[.45,1.22],[.42,1.46],[.33,1.66],[.2,1.8],[.13,1.98],[.05,1.86],[-.01,1.93],[-.06,1.8],[-.2,1.72],[-.37,1.57],[-.53,1.41],[-.62,1.3],[-.6,1.19],[-.47,1.15],[-.36,1.19],[-.3,1.1],[-.18,1.03],[-.13,.94],[-.21,.85],[-.3,.76]];
    const inside=(x,y)=>{let o=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,yi]=P[i],[xj,yj]=P[j];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))o=!o}return o};
    const dist=(x,y)=>{let m=1e9;for(let i=0,j=P.length-1;i<P.length;j=i++){const [ax,ay]=P[j],[bx,by]=P[i],dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));m=Math.min(m,Math.hypot(x-ax-dx*t,y-ay-dy*t))}return m};
    const T=.21,B=.13,f=(x,y)=>{const d=dist(x,y),t=Math.min(d/B,1);let z=T*Math.sqrt(1-(1-t)*(1-t));
      z-=.045*Math.exp(-((x+.13)**2+(y-1.55)**2)/.0016);           // eye
      z-=.03*Math.exp(-((x+.5)**2+(y-1.33)**2)/.0012);             // nostril
      if(x>.08&&y>1.0&&y<1.78&&d<.13)z-=.022*Math.sin((y-1)*42)**2*(1-d/.13);   // mane
      return Math.max(z,0)};
    for(let n=0;n<15500;){const x=-.65+R()*1.13,y=.76+R()*1.24;if(!inside(x,y))continue;n++;
      const z=f(x,y),e=.004,gx=(f(x+e,y)-f(x-e,y))/(2*e),gy=(f(x,y+e)-f(x,y-e))/(2*e);
      for(const s of [1,-1])c.push([x,y,s*z],nrm([-gx,-gy,s]),0)}   // outward normals: (-gx,-gy,1) on the near face, (-gx,-gy,-1) on the far one
    return c.done()}

  // ---------- the finale's objects (one per type) ----------
  // a turned surface from a profile [[y,r],…]; bend(y) can push points sideways (the hat's drooping tip)
  function lathe(c,prof,n,bend){const segs=[];let tot=0;
    for(let i=0;i<prof.length-1;i++){const [y0,r0]=prof[i],[y1,r1]=prof[i+1],w=Math.hypot(y1-y0,r1-r0)*(r0+r1+.02);segs.push([y0,r0,y1,r1,w]);tot+=w}
    for(let i=0;i<n;i++){let q=R()*tot,g=segs[0];for(const x of segs){if(q<x[4]){g=x;break}q-=x[4]}
      const k=R(),y=g[0]+(g[2]-g[0])*k,r=g[1]+(g[3]-g[1])*k,ph=R()*Math.PI*2,dy=g[2]-g[0],dr=g[3]-g[1],l=Math.hypot(dy,dr)||1,nr=dy/l,ny=-dr/l,b=bend?bend(y):0;
      c.push([r*Math.cos(ph)+b,y,r*Math.sin(ph)],[nr*Math.cos(ph),ny,nr*Math.sin(ph)],0)}}
  function box(c,x0,x1,y0,y1,z0,z1,n){const F=[[0,x0,[-1,0,0]],[0,x1,[1,0,0]],[1,y0,[0,-1,0]],[1,y1,[0,1,0]],[2,z0,[0,0,-1]],[2,z1,[0,0,1]]],L=[x1-x0,y1-y0,z1-z0];
    const A=F.map(([ax])=>L[(ax+1)%3]*L[(ax+2)%3]),T=A.reduce((a,b)=>a+b,0);
    F.forEach(([ax,v,nv],i)=>{const m=Math.round(n*A[i]/T);for(let j=0;j<m;j++){const p=[x0+R()*L[0],y0+R()*L[1],z0+R()*L[2]];p[ax]=v;c.push(p,nv,0)}})}
  // Wizard: a tall pointed hat with a wide brim, its tip drooping to one side
  function hat(){rnd=41;const c=new Cloud();
    lathe(c,[[0,.98],[.025,.99],[.05,.96],[.07,.5],[.12,.48],[.5,.38],[.9,.24],[1.25,.11],[1.55,.02],[1.62,0]],26000,y=>y>.75?.42*((y-.75)/.87)**2:0);
    lathe(c,[[0,.98],[-.02,.9],[-.01,.5],[0,.47]],5000);    // brim underside
    lathe(c,[[.07,.505],[.16,.49]],3000);                  // hat band
    return c.done()}
  // Rocketeer: a rocket with three fins, nose up
  function rocket(){rnd=53;const c=new Cloud();
    lathe(c,[[.12,.2],[.2,.3],[.35,.33],[1.0,.33],[1.25,.26],[1.45,.15],[1.6,.04],[1.64,0]],24000);
    lathe(c,[[.12,.2],[.02,.14],[0,.1]],2500);              // nozzle
    for(let k=0;k<3;k++){const a=k*Math.PI*2/3,P=(r,y)=>[r*Math.cos(a),y,r*Math.sin(a)];c.tri(P(.31,.62),P(.31,.14),P(.66,-.04),16000)}
    lathe(c,[[1.02,.335],[1.06,.34],[1.1,.335]],2500);      // a ring near the nose
    return c.done()}
  // Polyglot: a globe with an equator ring and a meridian
  function globe(){rnd=67;const c=new Cloud();
    for(let i=0;i<26000;i++){const u=R()*2-1,ph=R()*Math.PI*2,q=Math.sqrt(1-u*u),n=[q*Math.cos(ph),u,q*Math.sin(ph)];c.push([n[0]*.82,n[1]*.82+.95,n[2]*.82],n,0)}
    lathe(c,[[.93,1.02],[.97,1.04],[1.01,1.02]],4000);      // equator ring
    for(let i=0;i<3500;i++){const a=R()*Math.PI*2,r=.9;c.push([r*Math.cos(a)*.08,r*Math.sin(a)+.95,r*Math.cos(a)],[0,Math.sin(a),Math.cos(a)],0)}   // meridian
    lathe(c,[[0,.42],[.05,.42],[.08,.12],[.13,.06]],3000);  // stand
    return c.done()}
  // Craftsperson: a hammer, head and handle
  function hammer(){rnd=79;const c=new Cloud();
    box(c,-.62,.5,1.28,1.6,-.17,.17,15000);                // head
    lathe(c,[[1.34,.17],[1.44,.18],[1.54,.17]],0);
    for(let i=0;i<5000;i++){const t=R(),y=1.3+t*.26,x=.5+t*.32,z=(R()*2-1)*.17*(1-t*.5);c.push([x,y,z],nrm([.4,-1,0]),0)}   // claw
    lathe(c,[[0,.085],[.05,.1],[1.3,.075]],9000);          // handle
    return c.done()}
  // Explorer: a compass, face up, with its needle
  function compass(){rnd=83;const c=new Cloud();
    for(let i=0;i<13000;i++){const r=Math.sqrt(R())*.86,a=R()*Math.PI*2;c.push([r*Math.cos(a),.16,r*Math.sin(a)],[0,1,0],0)}   // face
    lathe(c,[[0,.9],[.12,.95],[.2,.92],[.17,.87]],12000);   // rim
    for(let i=0;i<5000;i++){const r=Math.sqrt(R())*.9,a=R()*Math.PI*2;c.push([r*Math.cos(a),0,r*Math.sin(a)],[0,-1,0],0)}
    c.tri([0,.19,-.72],[.09,.19,0],[-.09,.19,0],30000);c.tri([0,.19,.72],[-.09,.19,0],[.09,.19,0],30000);   // needle
    for(let k=0;k<4;k++){const a=k*Math.PI/2;for(let i=0;i<500;i++){const r=.7+R()*.12;c.push([r*Math.cos(a)+(R()-.5)*.03,.17,r*Math.sin(a)+(R()-.5)*.03],[0,1,0],0)}}   // N E S W ticks
    lathe(c,[[.2,.07],[.32,.07],[.32,0]],1200);             // the bow at the top
    return c.done()}
  // Scholar: an open scroll, rolled at top and bottom
  function scroll(){rnd=97;const c=new Cloud();
    for(let i=0;i<17000;i++){const x=(R()*2-1)*.7,y=.25+R()*1.4,z=.06*Math.sin((y-.25)*4.2);c.push([x,y,z],nrm([0,-.06*4.2*Math.cos((y-.25)*4.2),1]),2)}
    for(let i=0;i<1600;i++){const k=Math.floor(R()*7),y=.48+k*.16,x=(R()*2-1)*(k%3===2?.4:.55);c.push([x,y,.06*Math.sin((y-.25)*4.2)+.01],[0,0,1],2)}   // lines of text
    for(const y0 of [.2,1.7]){for(let i=0;i<7000;i++){const x=(R()*2-1)*.82,a=R()*Math.PI*2;c.push([x,y0+.13*Math.sin(a),.13*Math.cos(a)],[0,Math.sin(a),Math.cos(a)],0)}}
    return c.done()}

  // Seedling: a small mound of soil, a curved stem and two leaves
  function sprout(){rnd=101;const c=new Cloud();
    lathe(c,[[0,.62],[.06,.58],[.13,.42],[.18,.2],[.2,0]],9000);       // soil
    for(let i=0;i<7000;i++){const t=R(),a=R()*Math.PI*2,x0=.07*Math.sin(t*2.6),y=.16+t*1.04;c.push([x0+.036*Math.cos(a),y,.036*Math.sin(a)],[Math.cos(a),0,Math.sin(a)],0)}   // stem
    const top=[.07*Math.sin(2.6),1.2,0];
    for(const s of [-1,1]){const d=[s*.86,.5],L=s<0?.62:.72;
      for(let i=0;i<11000;i++){const u=R(),v=R()*2-1,w=.3*Math.sin(Math.PI*Math.pow(u,.8)),lift=.32*u*u;
        const x=top[0]+d[0]*u*L,y=top[1]+d[1]*u*L+lift-Math.abs(v)*.02,z=v*w,cup=.06*v*v;
        c.push([x,y+cup,z],nrm([-d[1]*s*.4,1,v*.5]),2)}}
    return c.done()}

  // per-icon framing: base yaw, sway, pitch, scale, vertical centre
  const ICONS={
    plane:{build:plane,drift:[.42,.07],yaw:.55,sway:.2,pitch:.05,scale:1.05,cy:0},
    book:{build:book,yaw:-.42,sway:.18,pitch:.95,scale:.98,cy:.15},
    knight:{build:knight,yaw:-.55,sway:.32,pitch:.12,scale:1.0,cy:1.0},
    hat:{build:hat,dis:.1,yaw:-.3,sway:.35,pitch:.28,scale:1.05,cy:.78},
    rocket:{build:rocket,drift:[.05,.1],yaw:.2,sway:.3,pitch:.12,scale:1.0,cy:.8},
    globe:{build:globe,yaw:0,sway:.6,pitch:.18,scale:1.05,cy:.85},
    hammer:{build:hammer,yaw:-.5,sway:.3,pitch:.2,scale:1.0,cy:.85},
    compass:{build:compass,dis:.3,yaw:.2,sway:.35,pitch:.95,scale:1.15,cy:.12},
    sprout:{build:sprout,yaw:.15,sway:.35,pitch:.22,scale:1.1,cy:.85},
    scroll:{build:scroll,dis:.2,yaw:-.25,sway:.25,pitch:.1,scale:1.0,cy:.95}
  };

  const VS=`precision highp float;
attribute vec3 aP,aN;attribute vec3 aD;
uniform float uT,uIn,uYaw,uPitch,uS,uD,uCy,uStill,uCtr,uDis;uniform vec2 uRes,uSh,uVel;
varying vec3 vC;varying float vA,vStreak;
float h1(float s){return fract(sin(s*91.345)*47453.5453);}
vec3 h3(float s){return vec3(h1(s),h1(s+1.7),h1(s+3.9));}
void main(){
  vec3 p=aP,n=aN;float h=aD.x,s=aD.y,g=aD.z;
  if(g>.5&&g<1.5){                                   // the turning page: lifts from the right block, arcs over, settles back
    float k=sin(uT*.75),a=1.55+1.12*k,c=-.85*k,u=p.x,th=a+c*u;
    p=vec3(u*cos(a+.5*c*u),.13+u*sin(a+.5*c*u),p.z);n=vec3(-sin(th),cos(th),0.);
  }
  p.y-=uCy;
  float cy=cos(uYaw),sy=sin(uYaw),cp=cos(uPitch),sp=sin(uPitch);
  p=vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z);n=vec3(cy*n.x+sy*n.z,n.y,-sy*n.x+cy*n.z);
  p=vec3(p.x,cp*p.y-sp*p.z,sp*p.y+cp*p.z);n=vec3(n.x,cp*n.y-sp*n.z,sp*n.y+cp*n.z);
  float vis=1.;
  if(g>.5){if(n.z<0.)n=-n;}else vis=smoothstep(-.18,.05,n.z);   // sheets are lit from either side; solids hide their back
  // light: ultramarine key from the upper left front, coral rim from the right and behind
  vec3 PK=vec3(-1.5,1.35,1.6),PR=vec3(1.9,-.35,.35),Lk=normalize(PK-p),Lr=normalize(PR-p);
  float ak=exp(-pow(length(PK-p)-1.2,2.)*.32),ar=exp(-pow(length(PR-p)-1.2,2.)*.45);   // light falls off across the object
  float dk=max(dot(n,Lk),0.)*ak,dr=max(dot(n,Lr),0.)*ar,fr=pow(1.-abs(n.z),2.)*ar;
  float rim=clamp(dr*1.15+fr*max(dot(n,Lr)+.55,0.)*.85,0.,1.);
  vec3 shade=vec3(.07,.10,.08),navy=vec3(.125,.227,.525),ultra=vec3(.267,.384,.867),lav=vec3(.66,.72,1.),
       coral=vec3(.94,.43,.34),hot=vec3(1.,.3,.12),pink=vec3(.843,.525,.765);
  vec3 col=mix(shade,navy,smoothstep(0.,.3,dk));col=mix(col,ultra,smoothstep(.3,.78,dk));col=mix(col,lav,smoothstep(.86,1.,dk)*.55);
  col=mix(col,mix(coral,hot,rim*rim),rim);col=mix(col,pink,clamp(dk*rim*1.4,0.,.55));
  float a=mix(.07,.78,max(dk,rim));
  col*=.78+.44*h1(s*7.3);                              // grain in the points themselves
  // dissolve: the lower part and the rim shed dust that drifts down and away
  float w=smoothstep(uDis,.0,h+(s-.5)*.3)+rim*.22*step(.6,h1(s*5.1));w=clamp(w,0.,1.)*(1.-uStill);
  float ph=fract(uT*.085+h1(s*13.7)),st=step(.955,h1(s*2.3))*step(.25,w);
  vec3 dir=normalize(h3(s*4.1)-.5)*.55+vec3(.22,-1.,0.);
  vec3 off=st>.5?vec3(0.,-1.35,0.):(dir+n*.25)*.95;
  p+=off*ph*w;a*=1.-ph*w*.9;
  // entrance: the points gather out of a cloud of dust
  float k=clamp(uIn*1.55-h1(s*9.9)*.55,0.,1.),e=1.-pow(1.-k,3.);
  p=mix(p+(h3(s*3.1)-.5)*vec3(2.6,2.2,1.2)+vec3(.35,.5,0.),p,e);a*=k*vis;
  float pz=2.9/(2.9-p.z*.55);
  vec2 sh=uSh-uVel*ph*w*1.6;                          // dust is left behind as the object drifts
  vec2 sc=vec2(.5*uRes.x,uCtr*uRes.y)+(vec2(p.x,-p.y)*pz+vec2(sh.x,-sh.y))*uS;
  gl_Position=vec4(sc/uRes*2.-1.,0.,1.);gl_Position.y=-gl_Position.y;
  vStreak=st;vC=col;vA=a;
  gl_PointSize=st>.5?(12.+22.*h1(s*6.1))*uD:(1.05+.8*h1(s*8.7))*uD*pz;
}`;
  const FS=`precision highp float;
varying vec3 vC;varying float vA,vStreak;uniform float uT;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 c=gl_PointCoord-.5;float a=vA;
  if(vStreak>.5){if(abs(c.x)>.07)discard;a*=(.5-c.y)*.75;}  // a thin vertical smear fading downwards
  else if(dot(c,c)>.25)discard;
  a*=.62+.76*h(gl_FragCoord.xy+fract(uT*7.)*91.);          // film grain
  a=clamp(a,0.,1.);gl_FragColor=vec4(vC*a,a);
}`;

  let canvas=null,gl=null,prog=null,U={},bufs={},cur=null,raf=0,t0=0,still=false,W=0,H=0,d=1,host=null;
  function init(){
    canvas=document.createElement('canvas');canvas.className='op-ico-gl';canvas.setAttribute('aria-hidden','true');
    d=Math.min(devicePixelRatio||1,2);W=Math.round(390*d);H=Math.round(340*d);canvas.width=W;canvas.height=H;
    gl=canvas.getContext('webgl',{premultipliedAlpha:true,alpha:true,antialias:false});if(!gl)return false;
    const sh=(t,src)=>{const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(o));return null}return o};
    const v=sh(gl.VERTEX_SHADER,VS),f=sh(gl.FRAGMENT_SHADER,FS);if(!v||!f)return false;
    prog=gl.createProgram();gl.attachShader(prog,v);gl.attachShader(prog,f);gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return false;
    gl.useProgram(prog);['uT','uIn','uYaw','uPitch','uS','uD','uCy','uStill','uCtr','uRes','uSh','uVel','uDis'].forEach(k=>U[k]=gl.getUniformLocation(prog,k));
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.viewport(0,0,W,H);
    still=matchMedia('(prefers-reduced-motion: reduce)').matches;return true}
  function buffer(kind){if(bufs[kind])return bufs[kind];const data=ICONS[kind].build(),b=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return bufs[kind]={b,n:data.length/9}}
  function draw(now){
    const ic=ICONS[cur],B=bufs[cur],t=(now-t0)/1000,k=Math.min(1,t/1.5);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER,B.b);
    const A=n=>gl.getAttribLocation(prog,n),st=36;
    [['aP',3,0],['aN',3,12],['aD',3,24]].forEach(([n,s,o])=>{const l=A(n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,st,o)});
    const sway=still?0:Math.sin(t*.45)*ic.sway;
    gl.uniform1f(U.uT,still?4:t);gl.uniform1f(U.uIn,still?1:k);gl.uniform1f(U.uYaw,ic.yaw+sway);gl.uniform1f(U.uPitch,ic.pitch+(still?0:Math.sin(t*.37)*.05));
    gl.uniform1f(U.uS,250*d*.36*ic.scale);gl.uniform1f(U.uCtr,125/340);gl.uniform1f(U.uDis,ic.dis??.4);/* how much of the lower part turns to dust */gl.uniform1f(U.uD,d);gl.uniform1f(U.uCy,ic.cy);gl.uniform1f(U.uStill,still?1:0);gl.uniform2f(U.uRes,W,H);
    // drift (the plane): glides left to right and back, with a slight rise and fall; velocity lets the dust trail behind
    const dr=ic.drift||[0,0],m=still?0:1,ws=.55;
    gl.uniform2f(U.uSh,m*Math.sin(t*ws)*dr[0],m*Math.sin(t*ws*2)*dr[1]);gl.uniform2f(U.uVel,m*Math.cos(t*ws)*dr[0],m*Math.cos(t*ws*2)*dr[1]);
    gl.drawArrays(gl.POINTS,0,B.n)}
  // keep drawing while its screen is showing: a story card that is on, or the summary while it is open
  const live=()=>{if(!host||!host.isConnected)return false;const sl=host.closest('.slide');if(sl)return sl.classList.contains('on');const sm=host.closest('.sum');return !!sm&&!sm.hidden};
  function loop(now){draw(now);if(!still&&live())raf=requestAnimationFrame(loop)}
  return{
    // put the shared canvas into a chapter opener's slot and play that chapter's icon from its dust entrance
    show(slot,kind){if(!gl&&!init())return false;cancelAnimationFrame(raf);host=slot;cur=kind;buffer(kind);
      if(canvas.parentNode!==slot)slot.appendChild(canvas);t0=performance.now();raf=requestAnimationFrame(loop);return true},
    frame(kind,t){if(!gl&&!init())return;cur=kind;buffer(kind);draw(t0+t*1000)},   // for tests
    get canvas(){return canvas}
  };
})();

import { WaveController, defaultStyle, duration } from 'distortion-waves';
import { VoiceRing, VoiceOrb } from 'voice-ring';
import { BorderBeam } from 'border-beam';
import { MetalFx, MetalText, METAL_BADGE_DEFAULTS, METAL_TEXT_DEFAULTS } from 'metal-fx';
import { createElement as h, useLayoutEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';

const mount=(C)=>(el,props)=>{const r=createRoot(el);r.render(h(C,props));return{set(p){r.render(h(C,p))}}};

/* Puts an existing DOM node inside a React-rendered wrapper, keeping the node itself (and its listeners). */
function Slot({node,style}){const ref=useRef(null);useLayoutEffect(()=>{const host=ref.current;if(host&&node.parentNode!==host)host.appendChild(node)},[node]);return h('div',{ref,style})}
function wrapInPlace(el){const holder=document.createElement('div');holder.className='vx-holder';el.parentNode.insertBefore(holder,el);return holder}

/* border-beam, library defaults (size 'md', colorVariant 'colorful', theme 'dark', 1.96s) around an existing element */
function mountBeam(el,{borderRadius,...props}={}){
  const holder=wrapInPlace(el),root=createRoot(holder);
  const render=p=>root.render(h(BorderBeam,{borderRadius,style:{width:'100%',display:'block'},...p},h(Slot,{node:el,style:{width:'100%',borderRadius}})));
  render(props);return{set:render};
}

/* metal-fx's MetalBadge material (the "New" pill), rebuilt at any size around an existing button.
   Same layers and values as MetalBadge: chromatic preset at strength 0.8 and shaderScale 1.6 masked to the whole
   shape, white fill, the white core (ellipse 49%, solid to 46%, opacity .94), the top->bottom wash (0) and the inner
   glow box-shadows (glow .41). `scale` is height / 25 (the badge's Figma height), as MetalBadge's own scale is. */
const D=METAL_BADGE_DEFAULTS;
const badgeShadow=(s,g)=>`inset 0px 0px ${8.333*s}px 0px rgba(255,255,255,${g}), inset 0px 0px ${8.333*s}px 0px rgba(255,255,255,${g}), inset 0px 0px 0px ${0.833*s}px rgba(255,255,255,0.5), inset 0px ${0.833*s}px 0px 0px rgba(255,255,255,0.78)`;
function mountMetalButton(el,{height,radius,width='auto',theme='dark',strength=1}={}){
  const holder=wrapInPlace(el),root=createRoot(holder),s=height/25,core=D.core;
  if(width==='100%')holder.style.width='100%';
  const fill={position:'absolute',inset:0,pointerEvents:'none',borderRadius:radius};
  const mask=(ctx,w,hh,dpr)=>{ctx.beginPath();ctx.roundRect(0,0,w,hh,radius*dpr);ctx.fill()};
  root.render(h(MetalFx,{preset:'chromatic',theme,strength:strength*D.metalOpacity,shaderScale:D.shaderScale,mask,glowMode:'ring',borderRadius:radius,
      style:{background:'#ffffff',borderRadius:radius,width}},
    h('div',{style:{position:'relative',width:width==='100%'?'100%':undefined,height,borderRadius:radius}},
      h('div',{'aria-hidden':'true',style:{...fill,background:`radial-gradient(ellipse ${core.size}% ${core.size}% at 50% 50%, rgba(255,255,255,1) ${core.r}%, rgba(255,255,255,0) ${Math.min(100,core.r+core.blur)}%)`,opacity:core.a}}),
      h('div',{'aria-hidden':'true',style:{...fill,background:`linear-gradient(to bottom, rgba(255,255,255,${D.gradient}), rgba(255,255,255,0))`,boxShadow:badgeShadow(s,D.glow)}}),
      h(Slot,{node:el,style:{position:'relative',width:width==='100%'?'100%':undefined,height,borderRadius:radius}}))));
}

/* metal-fx's MetalText (liquid-metal shader masked to the glyphs, light rim inside the top edge), for the big numbers.
   set() re-renders with new text or props, so the digits can type in and the metal can be eased in. */
function mountMetalText(el,props){const root=createRoot(el);let cur={theme:'dark',...props};
  const render=()=>root.render(h(MetalText,cur,cur.children));render();
  return{set(p){cur={...cur,...p};render()},defaults:METAL_TEXT_DEFAULTS}}

window.SolsticeVendor = { WaveController, defaultStyle, duration, mountRing: mount(VoiceRing), mountVoiceOrb: mount(VoiceOrb), mountBeam, mountMetalButton, mountMetalText };

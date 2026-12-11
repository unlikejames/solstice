import { WaveController, defaultStyle, duration } from 'distortion-waves';
import { VoiceRing, VoiceOrb } from 'voice-ring';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
const mount=(C)=>(el,props)=>{const r=createRoot(el);r.render(createElement(C,props));return{set(p){r.render(createElement(C,p))}}};
window.SolsticeVendor = { WaveController, defaultStyle, duration, mountRing: mount(VoiceRing), mountVoiceOrb: mount(VoiceOrb) };

// Renders the score offline along a typical story (orb, wait, cards, three chapters with page turns, reveal, close)
// and writes score-preview.wav, so the music can be heard without playing through the app. Run with Playwright's Chromium.
export const STORY=(()=>{const c=[['orb',0],['wait',4.5],['spiral',9,{dur:3.9}]];let t=12.9;
  for(let n=0;n<3;n++){c.push(['chapter',t,{n,hit:.85}]);t+=4.5;for(let k=0;k<(n===1?4:3);k++){c.push(['page',t]);t+=4.2}}
  c.push(['reveal',t,{hit:.85}]);t+=13;c.push(['close',t]);t+=9;c.push(['summary',t]);return {cues:c,end:t+8}})();

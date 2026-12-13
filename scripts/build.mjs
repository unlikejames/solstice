// Builds dist/index.html from src/template.html: inlines the palette, band, and vendor bundle.
// No dependencies; run with `node scripts/build.mjs`.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
const r = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = r('src/template.html')
  .replace('/*GRID*/', () => r('src/palette.js'))
  .replace('/*DEEPSEA*/', '')
  .replace('/*RIBBON*/', () => r('src/band.js'))
  .replace('/*ICONS*/', () => r('src/icons.js'))
  .replace('/*MUSIC*/', () => r('src/music.js'))
  .replace('/*GRADFN*/', '')
  .replace('/*VENDOR*/', () => r('vendor/bundle.js'))
  .replace('/*MATTER*/', () => r('vendor/matter.min.js'));   // matter-js 0.20.0 (MIT): the wall's physics
rmSync(new URL('../dist', import.meta.url), { recursive: true, force: true });   // start clean: no stale files ship
mkdirSync(new URL('../dist', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/index.html', import.meta.url), html);
cpSync(new URL('../public', import.meta.url), new URL('../dist', import.meta.url), { recursive: true });
// the licences of everything bundled ship with the site, at /licenses.txt
{ const { readdirSync } = await import('node:fs');
  const dir = new URL('../licenses/', import.meta.url);
  const parts = [r('THIRD_PARTY_NOTICES.md'), ...readdirSync(dir).sort().map(f => `\n\n==================== ${f} ====================\n\n` + readFileSync(new URL(f, dir), 'utf8'))];
  writeFileSync(new URL('../dist/licenses.txt', import.meta.url), parts.join('')); }
console.log('built dist/index.html', (html.length / 1024).toFixed(0) + ' KB');

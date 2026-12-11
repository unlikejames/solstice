# Solstice

Your year, in three chapters: **Shipped**, **Read** and **Learned**, told across twelve story cards.
Built for Netlify Unwrapped (Week 2: work tools / year in review).

- **AI Gateway** writes the recap.
- **Netlify Database** stores share links.

## Data sources (planned)
- **Shipped:** GitHub activity for the year.
- **Read:** Goodreads library export (CSV), or a public Open Library reading log; covers from the Open Library Covers API.
- **Learned:** commit messages and README files, summarised by the AI.

## Build
```
node scripts/build.mjs   # writes dist/index.html
```
`vendor/bundle.js` is built from `vendor/entry.js` with esbuild (`cd vendor && npm i && npx esbuild entry.js --bundle --minify --format=iife`).

## Credits
- distortion-waves and voice-ring by Jakub Antalik (Libraries.dev), MIT.
- React 18, MIT, Meta Platforms.

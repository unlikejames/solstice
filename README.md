# Solstice

Your GitHub year, told as a short story in three chapters: **Shipped**, **Read** and **Learned**.

Live: https://yoursolstice.netlify.app

Built for Netlify Unwrapped, Track 2 (year in review).

## What it does

1. You type a GitHub username.
2. Solstice reads that person's public 2026 activity: commits and contributions, the libraries their projects use (or the repos they starred), and the languages they wrote.
3. It plays the year back as a story, one card at a time.
   - **Shipped:** total commits, busiest day, go-to weekday and main project.
   - **Read:** libraries used or repos starred, what they had in common, the standout, and the one they kept coming back to.
   - **Learned:** new languages, the language they wrote most, a line from their own commits, and what the year taught them.
4. It ends by naming the kind of year it was: The Polyglot, The Scholar, The Wizard, The Rocketeer, The Craftsperson, The Explorer or The Seedling.
5. Each person gets a summary page with a 1080×1920 share image, a link (`/u/<username>`) that shows their summary to anyone they send it to, and Replay to watch it again.

The story is scored with a looping music track (with a mute button), and you can tap back through every page; the transitions run in reverse.

## Netlify primitives

**Netlify AI Gateway writes the words.**
- `netlify/functions/recap.mts` sends the year's numbers and names to Claude through AI Gateway.
- The model fills in one line per card, with a length limit for each.
- Every name the model picks (a library, a commit message) is checked against the real data before it is shown.
- If the AI is unavailable, every card falls back to a plain line written from the numbers.

**Netlify Database keeps each recap.**
- A finished, AI-written recap is saved to the `recaps` table (`netlify/database/migrations/`) and kept.
  - Watching the story again, looking the same name up later, or opening a share link reads the saved copy instead of calling the AI again, so a name is only ever written once.
- The edge function `netlify/edge-functions/share.ts` reads the same table to give each `/u/<username>` link its own preview title, for example "@name was The Polyglot in 2026".

**The wall.** On a computer, everyone who has unwrapped appears as a pill beside the story: their GitHub picture and @handle, falling and piling up on both sides (matter-js physics). Names are added when a story reaches its type, are stored in Netlify Database (`wall` table) and served by `/api/wall`. Only the browser that added a name can take it off.

**Also used:** Netlify Functions (`/api/year`, `/api/recap`, `/api/wall`), an Edge Function for share links, and function rate limits per visitor (12 a minute on `/api/recap`, 20 a minute on `/api/wall`).

## How the type is chosen

The final type is picked by fixed rules from the numbers, never by the AI, so the same year always gets the same type:

1. Under 10 commits or under 3 active days: **The Seedling**.
2. 3 or more new languages: **The Polyglot**.
3. 50 or more starred repos: **The Scholar**.
4. Otherwise, two measures decide:
   - **Rhythm:** steady means 30+ active days or a 7+ day streak.
   - **Focus:** focused means one repo holds 60%+ of commits and at most one new language.

| | Focused | Exploring |
|---|---|---|
| **In bursts** | The Rocketeer | The Wizard |
| **Steady** | The Craftsperson | The Explorer |

## Run it

```sh
npm install
node scripts/build.mjs        # writes dist/index.html
netlify dev                   # functions, edge function and database locally
```

Environment variables:
- `GITHUB_TOKEN`: a read-only token for the GitHub API.
- AI Gateway supplies `ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` on Netlify.

The music file (`public/music/solstice.mp3`) is licensed for this site only, so it is not in this repository; without it the story plays silently.

`vendor/bundle.js` is built from `vendor/entry.js` with esbuild:

```sh
cd vendor && npm install
npx esbuild entry.js --bundle --format=iife --minify --outfile=bundle.js
```

## Credits

Solstice stands on these open-source projects, fonts and one licensed music track. Thank you to their authors.

| What | Used for | Licence |
|---|---|---|
| [distortion-waves](https://libraries.dev), [voice-ring](https://libraries.dev), [border-beam](https://libraries.dev), [metal-fx](https://libraries.dev) by Jakub Antalik (Libraries.dev) | The colour waves between screens, the orbs, the beam round the username field, the metal buttons | MIT |
| [Paper Shaders](https://github.com/paper-design/shaders) by Paper Design (inside metal-fx) | The liquid-metal shader | Apache 2.0 |
| [React](https://react.dev) and ReactDOM by Meta | Runs the libraries above | MIT |
| [matter-js](https://github.com/liabru/matter-js) by Liam Brummitt | The physics of the pill wall | MIT |
| [Bagel Fat One](https://fonts.google.com/specimen/Bagel+Fat+One) by the Bagel Fat Project Authors | The big rounded numbers | SIL Open Font License 1.1 |
| [Geist and Geist Mono](https://vercel.com/font) by Vercel, [Inter](https://rsms.me/inter/) by Rasmus Andersson (loaded from Google Fonts) | The text | SIL Open Font License 1.1 |
| [Technology Upbeat Music](https://audiojungle.net/item/corporate-technology/35864805) by NeonFoxx (AudioJungle) | The music | AudioJungle Music Standard License, bought for this site |

Full licence texts and notices: [`licenses/`](licenses/) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md), also served at [/licenses.txt](https://yoursolstice.netlify.app/licenses.txt).

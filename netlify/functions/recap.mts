// GET /api/recap?u=<github login>
// The story: GitHub's numbers, plus the words for the twelve cards written by Claude through Netlify AI Gateway.
// Rule: every number on a card comes from GitHub; the model only writes words, and may only pick a repo,
// library or commit message that is in the data. Anything it returns is checked and clipped before use.
import type { Config, Context } from "@netlify/functions"
import Anthropic from "@anthropic-ai/sdk"
import { getYear, LOGIN } from "../lib/year.mts"
import { getDatabase } from "@netlify/database"

// Netlify Database: each written recap is saved under its username (table "recaps"), so a shared link
// (/u/<name>) opens instantly and shows exactly what its owner saw. Saved copies are kept for good, so a name always replays the same year.
// Saved recaps from before the last change to the type rules (The Seedling, 12 Dec 2026) or to the AI reply length (cut short before 20:38 UTC) are ignored, so nobody keeps an old type
export const RULES_SINCE = Date.parse("2026-12-12T20:38:00Z")
let db: ReturnType<typeof getDatabase> | null | undefined   // one client per instance, made on first use
const DB = () => { if (db === undefined) { try { db = getDatabase() } catch { db = null } } return db }

const MODEL = "claude-sonnet-5-5"   // listed on AI Gateway's live providers endpoint

const LIMITS = {
  numberLine: 40, rhythmLine: 60, workLine: 90, countLine: 50, theme: 24, themeLine: 70,
  standoutLine: 90, languagesLine: 60, quoteWhy: 60, takeaway: 110, closeLine: 60,
  weekdayLine: 60, constantLine: 70, mainLanguageLine: 70,
} as const

const TOOL = {
  name: "write_cards",
  description: "Write the words for a twelve-card year-in-review (four per chapter). Short, plain, warm, second person. No numbers that are not given. No emoji. No hashtags. No exclamation marks.",
  input_schema: {
    type: "object" as const,
    properties: {
      numberLine: { type: "string", description: `Card 1, under the big commit count. Lowercase, continuing the sentence "255 commits …", e.g. "across ten days of work." Never repeat the word commits. Max ${LIMITS.numberLine} chars.` },
      rhythmLine: { type: "string", description: `Card 2, under the busiest day. The card already says "Your busiest day", the date and "N contributions in a single day." One short sentence on their rhythm over the year (streak, when they worked); never repeat the date or that count. Max ${LIMITS.rhythmLine}.` },
      weekdayLine: { type: "string", description: `Card 3, under "Your go-to day", the weekday (plural, e.g. "Tuesdays.") and "N contributions on Tuesdays." One short line on what that says about how they work; never repeat the day or the count. Max ${LIMITS.weekdayLine}.` },
      workLine: { type: "string", description: `Card 3, under "Your main project" and the repo name. What it is, in their README's spirit, as one line. Max ${LIMITS.workLine}.` },
      countLine: { type: "string", description: `Card 4, under the big count and its unit ("repos starred." or "libraries your code was built on."). Don't repeat the unit; add something new. Max ${LIMITS.countLine}.` },
      theme: { type: "string", description: `Card 5, completes "Most of them were about …": 1-3 lowercase words, e.g. "motion" or "data tools". Max ${LIMITS.theme}.` },
      themeLine: { type: "string", description: `Card 5, one line about that theme. Max ${LIMITS.themeLine}.` },
      standoutName: { type: "string", description: "Card 6: exactly one name copied from the read list given (a starred repo or a library)." },
      standoutLine: { type: "string", description: `Card 6, under "The standout" and its name: why it stands out for them. Don't start with "The one". Max ${LIMITS.standoutLine}.` },
      constantLine: { type: "string", description: `Card 4 of Read. With libraries: under "Your constant", the library used in the most of their projects and "In N of your M projects.". With stars: under "The crowd favourite", the most-starred repo they starred and its star count. One line on it; never repeat the name or numbers. Max ${LIMITS.constantLine}.` },
      languagesLine: { type: "string", description: `Card 7, under the count and "new languages." (or "languages."). Never repeat the words new or languages; e.g. "Firsts for you this year." Max ${LIMITS.languagesLine}.` },
      mainLanguageLine: { type: "string", description: `Learned, card 2: under "What you wrote most", the language name and a bar of language shares. One line on it; never repeat the name or percentages. Max ${LIMITS.mainLanguageLine}.` },
      quote: { type: "string", description: "Card 8: one of their commit messages, copied exactly from the list given, that best sums up their year." },
      quoteWhy: { type: "string", description: `Card 8, under "From your commits" and the quote: a short line on why it sums up the year. Max ${LIMITS.quoteWhy}.` },
      takeaway: { type: "string", description: `Card 9: one sentence on what the year taught them. Max ${LIMITS.takeaway}.` },
      closeLine: { type: "string", description: `Closing card, under "That was your 2026." Max ${LIMITS.closeLine}.` },
    },
    required: ["numberLine", "rhythmLine", "workLine", "countLine", "theme", "themeLine", "standoutName", "standoutLine", "languagesLine", "quote", "weekdayLine", "constantLine", "mainLanguageLine", "quoteWhy", "takeaway", "closeLine"],
  },
}

const fmtDay = (iso: string) => iso ? new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }) : ""
const clipTo = (s: unknown, n: number) => {
  let t = String(s ?? "").replace(/\s+/g, " ").trim()
  if (t.length > n) t = t.slice(0, n).replace(/[\s,;:–-]+\S*$/, "").trim() + "…"
  return t
}

// What the cards show, decided from the data alone (also the fallback words if the model is unavailable)
function facts(d: any) {
  const s = d.shipped, r = d.read, l = d.learned
  const readItems = r.source === "stars"
    ? r.stars.map((x: any) => ({ name: x.name, about: x.description, kind: "star" }))
    : r.libraries.map((x: any) => ({ name: x.name, about: x.description ?? "", kind: x.dev ? "dev tool" : "library" }))
  const top = s.topRepos[0] ?? (s.newRepos[0] ? { name: `${d.user.login}/${s.newRepos[0].name}`, description: s.newRepos[0].description } : null)
  const newLangs = l.languages.filter((x: any) => x.new).map((x: any) => x.name)
  return {
    commits: s.commits, contributions: s.contributions, activeDays: s.activeDays, streak: s.longestStreak,
    busiestDay: s.busiestDay, byMonth: s.byMonth,
    topRepo: top ? { name: top.name.split("/").pop(), full: top.name, description: top.description ?? "" } : null,
    readSource: r.source, readCount: r.source === "stars" ? r.count : r.libraries.length, readItems: readItems.slice(0, 30),
    newLanguages: newLangs, allLanguages: l.languages.map((x: any) => x.name),
    commitMessages: [...new Set(l.commits.map((c: any) => c.message))].slice(0, 60) as string[],
    // go-to weekday: GitHub's calendar is Sunday-first; shown Monday-first
    byWeekday: [1, 2, 3, 4, 5, 6, 0].map(i => s.byWeekday[i] ?? 0),
    // Read card 4: the library in the most projects, or the most-starred repo they starred
    constant: r.source === "stars"
      ? (() => { const t = [...r.stars].sort((a: any, b: any) => b.stars - a.stars)[0]; return t ? { mode: "stars", name: t.name.split("/").pop(), full: t.name, stars: t.stars } : null })()
      : (() => { const t = [...r.libraries].sort((a: any, b: any) => b.repos.length - a.repos.length || Number(a.dev) - Number(b.dev))[0];
          const of = new Set(r.libraries.flatMap((x: any) => x.repos)).size; return t ? { mode: "libraries", name: t.name, repos: t.repos.length, of } : null })(),
    // The finale: a type picked by rules from the numbers (never by the model), so it is honest and repeatable.
    // Rhythm: steady when the work is spread out (30+ active days or a 7+ day streak), otherwise in bursts.
    // Focus: focused when one repo carries 60%+ of the commits and at most one language is new, otherwise exploring.
    // A very light year is The Seedling before anything else. Then two strong signals win: 3+ new languages (The Polyglot), a big reading year of 50+ stars (The Scholar).
    archetype: (() => {
      const steady = s.activeDays >= 30 || s.longestStreak >= 7
      const top = s.topRepos[0]?.commits ?? 0, all = s.topRepos.reduce((a: number, x: any) => a + x.commits, 0) || 1
      const newN = l.languages.filter((x: any) => x.new).length, focused = top / all >= .6 && newN <= 1
      const how = steady ? "steadily" : "in bursts"
      // too little to read a pattern from (under 10 commits, or under 3 active days): a gentle type, checked first
      if ((s.commits ?? 0) < 10 || s.activeDays < 3) return { key: "seedling", name: "The Seedling", icon: "sprout", reason: "A quiet start, with room to grow." }
      if (newN >= 3) return { key: "polyglot", name: "The Polyglot", icon: "globe", reason: `${newN} new languages, ${how}.` }
      if (r.source === "stars" && r.count >= 50) return { key: "scholar", name: "The Scholar", icon: "scroll", reason: `${r.count} repos starred, ${how}.` }
      if (!steady && !focused) return { key: "wizard", name: "The Wizard", icon: "hat", reason: "Big bursts, across many projects." }
      if (!steady && focused) return { key: "rocketeer", name: "The Rocketeer", icon: "rocket", reason: "Big bursts, on one main project." }
      if (steady && focused) return { key: "craftsperson", name: "The Craftsperson", icon: "hammer", reason: "Steady work, on one main project." }
      return { key: "explorer", name: "The Explorer", icon: "compass", reason: "Steady work, across many projects." }
    })(),
    // Learned card 2: language shares by bytes in this year's repos
    languageShares: (() => { const tot = l.languages.reduce((a: number, x: any) => a + x.bytes, 0) || 1
      return l.languages.slice(0, 5).map((x: any) => ({ name: x.name, pct: Math.round(x.bytes / tot * 1000) / 10 })) })(),
  }
}

function fallbackWords(f: ReturnType<typeof facts>) {
  return {
    numberLine: f.activeDays === 1 ? "in one day of work." : `across ${f.activeDays} days of work.`,
    rhythmLine: f.streak > 1 ? `Your longest run: ${f.streak} days in a row.` : "You worked in bursts.",
    workLine: f.topRepo?.description || "Where most of your year went.",
    countLine: f.readSource === "stars" ? "What caught your eye this year." : "Other people’s work, holding yours up.",
    theme: "", themeLine: "",
    standoutName: f.readItems[0]?.name ?? "", standoutLine: f.readItems[0]?.about ?? "",
    languagesLine: f.newLanguages.length ? "Firsts for you this year." : "What your code was written in.",
    quote: f.commitMessages[0] ?? "", quoteWhy: "",
    takeaway: f.commits < 10 ? "You started something." : "You kept shipping.", closeLine: "See you next year.",
    weekdayLine: "The day you most often sat down to build.",
    constantLine: f.constant?.mode === "stars" ? "A lot of people agree with you." : "The one you kept coming back to.",
    mainLanguageLine: "The language most of your code was written in.",
  }
}

async function writeWords(d: any, f: ReturnType<typeof facts>) {
  const anthropic = new Anthropic()   // AI Gateway injects ANTHROPIC_API_KEY and ANTHROPIC_BASE_URL
  const brief = {
    name: d.user.name || d.user.login, githubSince: d.user.since?.slice(0, 10), bio: d.user.bio,
    shipped: { commits: f.commits, contributions: f.contributions, activeDays: f.activeDays, longestStreak: f.streak,
      busiestDay: { date: fmtDay(f.busiestDay.date), count: f.busiestDay.count }, contributionsByMonth: f.byMonth,
      mainRepo: f.topRepo, newRepos: d.shipped.newRepos, pullRequests: d.shipped.pullRequestsList.slice(0, 12) },
    read: { source: f.readSource, count: f.readCount, items: f.readItems },
    learned: { newLanguages: f.newLanguages, languages: f.allLanguages, languageShares: f.languageShares, commitMessages: f.commitMessages },
    weekday: { contributionsMonToSun: f.byWeekday }, constant: f.constant, archetype: f.archetype,
    readmes: d.readmes,
  }
  const msg = await anthropic.messages.create({
    model: MODEL, max_tokens: 3000,   // 1200 cut the reply short: the later cards fell back to stock lines
    system: "You write the words for Solstice, a quiet, Apple-like year-in-review of someone's 2026 on GitHub. " +
      "Write very little: short lines, plain words, second person, calm and warm, never salesy. " +
      "Never state a number that is not in the data; prefer no number at all in your lines, since the cards already show them. " +
      "If their year was short (for example they started late in the year), say so kindly instead of implying a full year. " +
      "Only name repos, libraries and commit messages that appear in the data. British spelling. " +
      "Always answer by calling the write_cards tool exactly once, with every field filled; write nothing else.",
    // this model rejects a forced tool choice ("tool"/"any"), so the tool is offered and the instructions require it
    tools: [TOOL], tool_choice: { type: "auto" },
    messages: [{ role: "user", content: "Here is their year as JSON. Write the cards.\n\n" + JSON.stringify(brief) }],
  })
  const use = msg.content.find((c: any) => c.type === "tool_use") as any
  if (!use) {   // fallback: the same fields sent back as JSON in plain text
    const text = msg.content.filter((c: any) => c.type === "text").map((c: any) => c.text).join("")
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)
    try { const words = JSON.parse(json); if (words && typeof words === "object") return { words, usage: msg.usage } } catch {}
    throw new Error("no tool_use in reply")
  }
  return { words: use.input, usage: msg.usage }
}

export default async (req: Request, _context: Context) => {
  const u = new URL(req.url).searchParams.get("u")?.trim().replace(/^@/, "") ?? ""
  if (!LOGIN.test(u)) return Response.json({ error: "bad-username" }, { status: 400 })
  const key = u.toLowerCase()
  try {
    const d = DB(), [row]: any[] = d ? await d.sql`SELECT body, saved_at FROM recaps WHERE login = ${key}` : []
    const at = row ? new Date(row.saved_at).getTime() : 0
    if (row && at >= RULES_SINCE) return Response.json({ ...row.body, saved: true })   // a written recap is kept for good: the same name always replays the same year
  } catch {}
  const token = Netlify.env.get("GITHUB_TOKEN")
  if (!token) return Response.json({ error: "server-not-configured" }, { status: 500 })

  const y = await getYear(u, token)
  if (y.ok === false) return Response.json({ error: y.error, detail: y.detail }, { status: y.status })
  const d = y.data, f = facts(d)

  let w: any = fallbackWords(f), ai = false, usage: any = null, aiError: string | null = null
  if (Netlify.env.get("ANTHROPIC_BASE_URL")) {
    try { const r = await writeWords(d, f); w = { ...w, ...r.words }; usage = r.usage; ai = true }
    catch (e) { aiError = String(e).slice(0, 200) }
  } else aiError = "ai-gateway-not-active"

  // keep the model honest: picks must exist in the data, lines stay within their lengths
  const names = f.readItems.map((x: any) => x.name)
  const standout = names.includes(w.standoutName) ? w.standoutName : names[0] ?? ""
  const quote = f.commitMessages.includes(w.quote) ? w.quote : f.commitMessages[0] ?? ""
  const standoutItem = f.readItems.find((x: any) => x.name === standout)
  const L = (k: keyof typeof LIMITS) => clipTo(w[k], LIMITS[k])

  const cards = {
    shipped: [
      { kind: "number", value: f.commits, unit: f.commits === 1 ? "commit" : "commits", line: L("numberLine") },
      { kind: "rhythm", day: fmtDay(f.busiestDay.date), count: f.busiestDay.count, byMonth: f.byMonth, streak: f.streak, line: L("rhythmLine") },
      { kind: "weekday", byWeekday: f.byWeekday, line: L("weekdayLine") },
      { kind: "work", name: f.topRepo?.name ?? "", line: L("workLine") },
    ],
    read: [
      { kind: "count", value: f.readCount, source: f.readSource, line: L("countLine") },
      { kind: "theme", theme: L("theme"), names: names.slice(0, 14), line: L("themeLine") },
      // if the AI named this standout but wrote no line for it, say nothing rather than borrow another item's description
      { kind: "standout", name: standout, about: clipTo(standoutItem?.about, 120), line: w.standoutName === standout || standout === f.readItems[0]?.name ? L("standoutLine") : "" },
      { kind: "constant", ...(f.constant ?? { mode: "libraries", name: "", repos: 0, of: 0 }), line: L("constantLine") },
    ],
    learned: [
      { kind: "languages", value: f.newLanguages.length || f.allLanguages.length, names: (f.newLanguages.length ? f.newLanguages : f.allLanguages).slice(0, 8), isNew: f.newLanguages.length > 0, line: L("languagesLine") },
      { kind: "mainlang", shares: f.languageShares, line: L("mainLanguageLine") },
      { kind: "quote", text: clipTo(quote, 120), line: L("quoteWhy") },
      { kind: "takeaway", line: L("takeaway") },
    ],
    archetype: f.archetype,
    calendar: d.shipped.calendar ?? null,   // daily counts for the contribution grid (numbers only, straight from GitHub)
    close: { line: L("closeLine") },
  }
  const body = { user: d.user, year: d.year, cards, ai, model: ai ? MODEL : null }
  if (ai) {   // only a full, written recap is kept
    try { const d = DB(); if (d) await d.sql`INSERT INTO recaps (login, body, saved_at) VALUES (${key}, ${JSON.stringify(body)}::jsonb, NOW())
      ON CONFLICT (login) DO UPDATE SET body = EXCLUDED.body, saved_at = NOW()` } catch {}
  }
  return Response.json({ ...body, aiError, usage }, {
    headers: ai ? {
      // the CDN also keeps a written recap a day per username; the database copy behind it never expires
      "Netlify-CDN-Cache-Control": "public, durable, max-age=86400, stale-while-revalidate=3600",
      "Netlify-Vary": "query=u",
    } : { "Cache-Control": "no-store" },
  })
}

export const config: Config = {
  path: "/api/recap", method: "GET",
  // each new username costs a model call: cap it per visitor
  rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ["ip", "domain"] },
}

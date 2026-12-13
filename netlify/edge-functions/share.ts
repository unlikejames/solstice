// /u/<github login>: a shared Solstice. Serves the app (which plays that person's year) with a link preview
// naming them and their type, read from the recap saved in Netlify Database when they watched it.
import type { Config, Context } from "@netlify/edge-functions"
import { getDatabase } from "@netlify/database"
// same cut-off as /api/recap: older saved recaps may carry a type from before the Seedling rule
const RULES_SINCE = Date.parse("2026-12-12T20:38:00Z")

let db: ReturnType<typeof getDatabase> | null | undefined
const DB = () => { if (db === undefined) { try { db = getDatabase() } catch { db = null } } return db }

const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/
// one preview picture per type (public/og/<type>.jpg, drawn by scripts/og.py with the app's own icon and title)
const TYPES = new Set(["polyglot", "scholar", "wizard", "rocketeer", "craftsperson", "explorer", "seedling"])
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!))

export default async (req: Request, context: Context) => {
  const login = decodeURIComponent(new URL(req.url).pathname.split("/")[2] ?? "")
  const res = await context.next()
  if (!LOGIN.test(login) || !(res.headers.get("content-type") ?? "").includes("text/html")) return res
  let title = `@${login}'s 2026, in three chapters`, desc = "A year on GitHub: what they shipped, read and learned.", img = "/og.png", alt = "Solstice: your year on GitHub, in three chapters"
  try {
    const d = DB(), [row]: any[] = d ? await d.sql`SELECT body FROM recaps WHERE login = ${login.toLowerCase()} AND saved_at >= ${new Date(RULES_SINCE).toISOString()}::timestamptz` : []
    const a = row?.body?.cards?.archetype
    if (a?.name) { title = `@${login} was ${a.name} in 2026`; desc = a.reason || desc }
    if (TYPES.has(a?.key)) { img = `/og/${a.key}.jpg`; alt = `${a.name}: their 2026 on GitHub, on Solstice` }
  } catch {}
  const origin = new URL(req.url).origin, url = `${origin}/u/${login}`
  const meta = `<title>${esc(title)} · Solstice</title>
<meta property="og:type" content="website"><meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${origin}${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${origin}${img}"><meta name="twitter:image:alt" content="${esc(alt)}">`
  const html = (await res.text()).replace(/<title>[^<]*<\/title>[\s\S]*?<!--\/og-->/, meta)
  const headers = new Headers(res.headers); headers.delete("content-length")
  return new Response(html, { status: res.status, headers })
}

export const config: Config = { path: "/u/*" }

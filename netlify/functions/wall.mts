// /api/wall — the people who have unwrapped their year, shown as pills beside the story on desktop.
//
// GET                 { count, people: the 40 most recent names that are not hidden, [{ login, avatar }] }
// POST   {login}      adds a name when its story reaches the "You were …" card. The browser that adds it
//                     gets a random key back; only that key can take the name off again.
// DELETE ?u=&k=       hides the name (the X on your own pill). A hidden name is never added back.
//
// Stored in Netlify Database (table "wall"). Names are checked against GitHub before they go up.
import type { Config } from "@netlify/functions"
import { getDatabase } from "@netlify/database"
import { LOGIN } from "../lib/year.mts"
import { createHash, randomBytes } from "node:crypto"

let db: ReturnType<typeof getDatabase> | null | undefined
const DB = () => { if (db === undefined) { try { db = getDatabase() } catch { db = null } } return db }
const sha = (s: string) => createHash("sha256").update(s).digest("hex")
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } })

export default async (req: Request) => {
  const d = DB()
  if (!d) return json({ error: "no database" }, 503)

  if (req.method === "GET") {
    const rows: any[] = await d.sql`SELECT login, avatar FROM wall WHERE NOT hidden ORDER BY added_at DESC LIMIT 40`
    const [c]: any[] = await d.sql`SELECT count(*)::int AS n FROM wall WHERE NOT hidden`
    return json({ count: c?.n ?? rows.length, people: rows }, 200, {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Netlify-CDN-Cache-Control": "public, durable, max-age=30, stale-while-revalidate=60",   // cheap however many people watch
      "Access-Control-Allow-Origin": "*",
    })
  }

  if (req.method === "POST") {
    let login = ""
    try { login = String((await req.json())?.login ?? "") } catch {}
    if (!LOGIN.test(login)) return json({ error: "bad login" }, 400)
    const key = login.toLowerCase()
    const [row]: any[] = await d.sql`SELECT hidden FROM wall WHERE login = ${key}`
    if (row) return json({ ok: !row.hidden, hidden: !!row.hidden, key: null })   // already up (or taken down by its owner)
    // the name must be a real GitHub account; its picture comes from there too
    const token = Netlify.env.get("GITHUB_TOKEN")
    const gh = await fetch(`https://api.github.com/users/${encodeURIComponent(login)}`, {
      headers: { "User-Agent": "solstice", Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    })
    if (!gh.ok) return json({ error: "unknown user" }, 404)
    const u: any = await gh.json()
    const avatar = String(u.avatar_url || "")
    if (!/^https:\/\/avatars\.githubusercontent\.com\//.test(avatar)) return json({ error: "no avatar" }, 422)
    const k = randomBytes(18).toString("hex")
    await d.sql`INSERT INTO wall (login, avatar, key_hash) VALUES (${key}, ${avatar}, ${sha(k)}) ON CONFLICT (login) DO NOTHING`
    return json({ ok: true, key: k, avatar })
  }

  if (req.method === "DELETE") {
    const url = new URL(req.url), login = (url.searchParams.get("u") || "").toLowerCase(), k = url.searchParams.get("k") || ""
    if (!LOGIN.test(login) || !k) return json({ error: "bad request" }, 400)
    const res: any[] = await d.sql`UPDATE wall SET hidden = TRUE WHERE login = ${login} AND key_hash = ${sha(k)} RETURNING login`
    return res.length ? json({ ok: true }) : json({ error: "not yours" }, 403)
  }

  return json({ error: "method" }, 405)
}

export const config: Config = {
  path: "/api/wall",
  method: ["GET", "POST", "DELETE"],
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
}

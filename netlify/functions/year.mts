// GET /api/year?u=<github login> — the raw GitHub year (see netlify/lib/year.mts)
import type { Config, Context } from "@netlify/functions"
import { getYear, LOGIN } from "../lib/year.mts"

export default async (req: Request, _context: Context) => {
  const u = new URL(req.url).searchParams.get("u")?.trim().replace(/^@/, "") ?? ""
  if (!LOGIN.test(u)) return Response.json({ error: "bad-username" }, { status: 400 })
  const token = Netlify.env.get("GITHUB_TOKEN")
  if (!token) return Response.json({ error: "server-not-configured" }, { status: 500 })
  const r = await getYear(u, token)
  if (r.ok === false) return Response.json({ error: r.error, detail: r.detail }, { status: r.status })
  return Response.json(r.data, {
    headers: {
      // the same username asks GitHub at most once an hour; the CDN keys the cache on ?u=
      "Netlify-CDN-Cache-Control": "public, durable, max-age=3600, stale-while-revalidate=600",
      "Netlify-Vary": "query=u",
    },
  })
}

export const config: Config = { path: "/api/year", method: "GET" }

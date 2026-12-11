// GET /api/year?u=<github login>
// Gathers one person's public 2026 on GitHub — the raw material the recap is written from.
//   Shipped: contributions, commits per repo, pull requests, new repos
//   Read:    repos they starred during the year (with when); backup: the libraries their year's code uses
//   Learned: languages they used this year that they hadn't before, and their commit messages
// Reads GITHUB_TOKEN (fine-grained, public repositories read-only) so it can make 5,000 requests an hour.
import type { Config, Context } from "@netlify/functions"

const YEAR = 2026
const FROM = `${YEAR}-01-01T00:00:00Z`
const TO = `${YEAR}-12-31T23:59:59Z`
const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i

const QUERY = `query($login:String!,$from:DateTime!,$to:DateTime!){
  user(login:$login){
    login name avatarUrl createdAt bio
    contributionsCollection(from:$from,to:$to){
      totalCommitContributions totalPullRequestContributions totalPullRequestReviewContributions
      totalIssueContributions totalRepositoriesWithContributedCommits restrictedContributionsCount
      contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } }
      commitContributionsByRepository(maxRepositories:12){
        repository{ nameWithOwner name description url isPrivate stargazerCount primaryLanguage{ name } }
        contributions{ totalCount }
      }
      pullRequestContributions(first:30){ nodes{ pullRequest{ title merged createdAt repository{ nameWithOwner } } } }
    }
    repositories(first:100,ownerAffiliations:OWNER,privacy:PUBLIC,orderBy:{field:CREATED_AT,direction:DESC}){
      nodes{ name nameWithOwner description createdAt pushedAt isFork stargazerCount
        primaryLanguage{ name } languages(first:6,orderBy:{field:SIZE,direction:DESC}){ edges{ size node{ name } } } }
    }
  }
}`

async function gh(path: string, token: string, accept = "application/vnd.github+json") {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: accept, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "solstice-year-in-review" },
  })
  return res
}

const firstLine = (m: string) => m.split("\n")[0].slice(0, 140)
const clip = (s: string | null | undefined, n: number) => (s ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, n)

export default async (req: Request, _context: Context) => {
  const u = new URL(req.url).searchParams.get("u")?.trim().replace(/^@/, "") ?? ""
  if (!LOGIN.test(u)) return Response.json({ error: "bad-username" }, { status: 400 })
  const token = Netlify.env.get("GITHUB_TOKEN")
  if (!token) return Response.json({ error: "server-not-configured" }, { status: 500 })

  // 1) profile, contributions and repos in one GraphQL call
  const gq = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "solstice-year-in-review" },
    body: JSON.stringify({ query: QUERY, variables: { login: u, from: FROM, to: TO } }),
  })
  if (!gq.ok) return Response.json({ error: "github-unavailable", status: gq.status }, { status: 502 })
  const { data, errors } = await gq.json()
  const user = data?.user
  if (!user) return Response.json({ error: "not-found", detail: errors?.[0]?.message }, { status: 404 })
  const cc = user.contributionsCollection

  // Shipped: calendar stats
  const days: { date: string; count: number }[] = cc.contributionCalendar.weeks.flatMap((w: any) =>
    w.contributionDays.map((d: any) => ({ date: d.date, count: d.contributionCount })))
  const active = days.filter(d => d.count > 0)
  let streak = 0, run = 0
  for (const d of days) { run = d.count > 0 ? run + 1 : 0; streak = Math.max(streak, run) }
  const busiestDay = days.reduce((a, b) => (b.count > a.count ? b : a), { date: "", count: 0 })
  const byMonth = Array.from({ length: 12 }, (_, m) => days.filter(d => new Date(d.date).getUTCMonth() === m).reduce((s, d) => s + d.count, 0))
  const byWeekday = Array.from({ length: 7 }, (_, w) => days.filter(d => new Date(d.date).getUTCDay() === w).reduce((s, d) => s + d.count, 0))

  const repos = user.repositories.nodes.filter((r: any) => !r.isFork)
  const newRepos = repos.filter((r: any) => r.createdAt >= FROM && r.createdAt <= TO)
  const topRepos = cc.commitContributionsByRepository.filter((r: any) => !r.repository.isPrivate)
    .map((r: any) => ({ name: r.repository.nameWithOwner, description: clip(r.repository.description, 160), language: r.repository.primaryLanguage?.name ?? null, commits: r.contributions.totalCount, stars: r.repository.stargazerCount }))
  const prs = cc.pullRequestContributions.nodes.map((n: any) => ({ title: n.pullRequest.title, merged: n.pullRequest.merged, repo: n.pullRequest.repository.nameWithOwner }))

  // Learned: languages in this year's repos that weren't in earlier ones (by bytes, from GitHub's language stats)
  const langsOf = (list: any[]) => {
    const m = new Map<string, number>()
    for (const r of list) for (const e of r.languages.edges) m.set(e.node.name, (m.get(e.node.name) ?? 0) + e.size)
    return m
  }
  const before = langsOf(repos.filter((r: any) => r.createdAt < FROM && r.pushedAt < FROM))
  const thisYear = langsOf(repos.filter((r: any) => r.pushedAt >= FROM))
  const languages = [...thisYear.entries()].sort((a, b) => b[1] - a[1]).map(([name, bytes]) => ({ name, bytes, new: !before.has(name) }))

  // 2) Read: stars given during the year (starred_at needs the star+json media type), newest first
  const stars: any[] = []
  for (let page = 1; page <= 5; page++) {
    const r = await gh(`/users/${u}/starred?per_page=100&page=${page}&sort=created&direction=desc`, token, "application/vnd.github.star+json")
    if (!r.ok) break
    const batch = await r.json()
    for (const s of batch) if (s.starred_at >= FROM && s.starred_at <= TO)
      stars.push({ at: s.starred_at, name: s.repo.full_name, description: clip(s.repo.description, 160), language: s.repo.language, topics: (s.repo.topics ?? []).slice(0, 6), stars: s.repo.stargazers_count })
    if (batch.length < 100 || batch.at(-1)?.starred_at < FROM) break
  }
  const starsByMonth = Array.from({ length: 12 }, (_, m) => stars.filter(s => new Date(s.at).getUTCMonth() === m).length)

  // Read, backup: the libraries their year's code depends on (package.json, requirements.txt) — the docs they had to read.
  // Always gathered; the recap leads with stars when there are some, and with libraries when there aren't.
  const yearRepos = repos.filter((r: any) => r.pushedAt >= FROM).slice(0, 6)
  const libs = new Map<string, { name: string; ecosystem: string; dev: boolean; repos: string[] }>()
  const addLib = (name: string, ecosystem: string, dev: boolean, repo: string) => {
    const key = ecosystem + ":" + name.toLowerCase(), cur = libs.get(key)
    if (cur) { if (!cur.repos.includes(repo)) cur.repos.push(repo); cur.dev = cur.dev && dev }
    else libs.set(key, { name, ecosystem, dev, repos: [repo] })
  }
  await Promise.all(yearRepos.map(async (r: any) => {
    const [pkg, req] = await Promise.all([
      gh(`/repos/${r.nameWithOwner}/contents/package.json`, token, "application/vnd.github.raw+json"),
      gh(`/repos/${r.nameWithOwner}/contents/requirements.txt`, token, "application/vnd.github.raw+json"),
    ])
    if (pkg.ok) try {
      const j = JSON.parse(await pkg.text())
      for (const n of Object.keys(j.dependencies ?? {})) addLib(n, "npm", false, r.name)
      for (const n of Object.keys(j.devDependencies ?? {})) addLib(n, "npm", true, r.name)
    } catch {}
    if (req.ok) for (const line of (await req.text()).split("\n")) {
      const n = line.trim().split(/[<>=~!\[;\s]/)[0]
      if (n && !n.startsWith("#") && !n.startsWith("-")) addLib(n, "pypi", false, r.name)
    }
  }))
  // runtime libraries first, then the ones used in the most repos; a one-line description from the registry for the top few
  const libraries = [...libs.values()].sort((a, b) => Number(a.dev) - Number(b.dev) || b.repos.length - a.repos.length).slice(0, 40)
  await Promise.all(libraries.slice(0, 12).map(async (l: any) => {
    try {
      const url = l.ecosystem === "npm" ? `https://registry.npmjs.org/${l.name.replace("/", "%2F")}/latest` : `https://pypi.org/pypi/${encodeURIComponent(l.name)}/json`
      const res = await fetch(url, { headers: { Accept: "application/json" } })
      if (res.ok) { const j = await res.json(); l.description = clip(l.ecosystem === "npm" ? j.description : j.info?.summary, 140) }
    } catch {}
  }))

  // 3) Learned: this year's commit messages in their busiest public repos, and a few READMEs
  const commitRepos = topRepos.slice(0, 5)
  const commits = (await Promise.all(commitRepos.map(async (r: any) => {
    const res = await gh(`/repos/${r.name}/commits?author=${u}&since=${FROM}&until=${TO}&per_page=30`, token)
    if (!res.ok) return []
    return (await res.json()).map((c: any) => ({ repo: r.name, message: firstLine(c.commit.message), date: c.commit.author?.date }))
  }))).flat()
  const readme = async (full: string, n: number) => {
    const res = await gh(`/repos/${full}/readme`, token, "application/vnd.github.raw+json")
    return res.ok ? { repo: full, text: clip(await res.text(), n) } : null
  }
  const readmes = (await Promise.all([
    ...topRepos.slice(0, 3).map((r: any) => readme(r.name, 1200)),
    ...stars.slice(0, 5).map(s => readme(s.name, 600)),
  ])).filter(Boolean)

  const body = {
    year: YEAR,
    user: { login: user.login, name: user.name, avatar: user.avatarUrl, bio: clip(user.bio, 160), since: user.createdAt },
    shipped: {
      contributions: cc.contributionCalendar.totalContributions,
      commits: cc.totalCommitContributions, pullRequests: cc.totalPullRequestContributions, reviews: cc.totalPullRequestReviewContributions,
      issues: cc.totalIssueContributions, reposContributedTo: cc.totalRepositoriesWithContributedCommits, privateContributions: cc.restrictedContributionsCount,
      activeDays: active.length, longestStreak: streak, busiestDay, byMonth, byWeekday,
      topRepos, pullRequestsList: prs, newRepos: newRepos.map((r: any) => ({ name: r.name, description: clip(r.description, 160), language: r.primaryLanguage?.name ?? null, created: r.createdAt })),
    },
    read: { source: stars.length >= 3 ? "stars" : "libraries", count: stars.length, byMonth: starsByMonth, stars: stars.slice(0, 60), libraries },
    learned: { languages, commits: commits.slice(0, 120) },
    readmes,
  }
  return Response.json(body, {
    headers: {
      // the same username asks GitHub at most once an hour; the CDN keys the cache on ?u=
      "Netlify-CDN-Cache-Control": "public, durable, max-age=3600, stale-while-revalidate=600",
      "Netlify-Vary": "query=u",
    },
  })
}

export const config: Config = { path: "/api/year", method: "GET" }

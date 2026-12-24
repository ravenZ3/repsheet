import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { unstable_cache } from "next/cache"
import { authOptions } from "@/lib/authOptions"
import prisma from "@/lib/prisma"
import { errorResponse, PublicError } from "@/lib/apiError"
import { limit } from "@/lib/rateLimit"
import { fetchSubmissionsSince } from "@/lib/codeforcesSync"
import { findMissedProblems, type ContestProblem, type MissedProblem } from "@/lib/missedProblems"

const TIMEOUT_MS = 10_000
const timedFetch = (url: string) => fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" })

async function codeforces<T>(path: string): Promise<T> {
  const res = await timedFetch(`https://codeforces.com/api/${path}`)
  const data = await res.json().catch(() => null)
  if (data?.status !== "OK") throw new PublicError("Codeforces is not answering right now", 502)
  return data.result
}

// The full list is several MB and changes slowly. Trimmed, it fits the cache.
const contestProblems = unstable_cache(
  async (): Promise<[number, string, string, number][]> => {
    const { problems } = await codeforces<{ problems: { contestId?: number; index: string; name: string; rating?: number }[] }>("problemset.problems")
    return problems.flatMap((p) => (p.contestId && p.rating ? [[p.contestId, p.index, p.name, p.rating] as [number, string, string, number]] : []))
  },
  ["codeforces-contest-problems"],
  { revalidate: 12 * 60 * 60 }
)

// Codeforces allows few requests, and a dashboard is opened often.
const KEEP_MS = 5 * 60 * 1000
const recent = new Map<string, { until: number; missed: MissedProblem[] }>()

async function missedFor(handle: string): Promise<MissedProblem[]> {
  const { submissions } = await fetchSubmissionsSince(handle, 0, timedFetch)
  const [changes, table] = await Promise.all([
    codeforces<{ contestId: number; newRating: number; ratingUpdateTimeSeconds: number }[]>(`user.rating?handle=${encodeURIComponent(handle)}`),
    contestProblems(),
  ])
  const problems: ContestProblem[] = table.map(([contestId, index, name, rating]) => ({ contestId, index, name, rating }))
  return findMissedProblems(
    submissions,
    changes.map((c) => ({ contestId: c.contestId, at: c.ratingUpdateTimeSeconds })),
    problems,
    changes.at(-1)?.newRating ?? null
  )
}

/** Contest problems near the user's level they have not solved yet. `?fresh=1` skips the short cache. */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  try {
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { codeforcesHandle: true } })
    const handle = user?.codeforcesHandle?.trim()
    if (!handle) return NextResponse.json({ missed: [] })

    const key = handle.toLowerCase()
    const kept = recent.get(key)
    if (kept && kept.until > Date.now() && !req.nextUrl.searchParams.has("fresh")) {
      return NextResponse.json({ missed: kept.missed })
    }
    const allowed = await limit(`missed:${session.user.id}`, 10, 60_000)
    if (!allowed.ok) throw new PublicError("Checked a moment ago. Try again in a minute.", 429)

    const missed = await missedFor(handle)
    if (recent.size > 500) recent.clear()
    recent.set(key, { until: Date.now() + KEEP_MS, missed })
    return NextResponse.json({ missed })
  } catch (error) {
    const { status, message } = errorResponse("missed", error, "Could not load your contest problems")
    return NextResponse.json({ error: message }, { status })
  }
}

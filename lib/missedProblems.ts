import type { CfSubmission } from "@/lib/codeforcesSync"

/**
 * Problems a user met in a Codeforces contest near their level and still has
 * not solved. These teach the most per hour: the right difficulty, and already
 * proven to be out of reach on the day.
 */

export interface ContestProblem {
  contestId: number
  index: string
  name: string
  rating: number | null
}

export interface MissedProblem {
  name: string
  url: string
  rating: number | null
  /** Submissions during the contest. 0 means they never got to it. */
  tries: number
  contestDate: string | null
}

/** How far above the user's rating a problem can be and still be worth doing now. */
export const REACH = 300
/** For people with no rating yet. */
export const STARTING_LEVEL = 800

// Virtual and unofficial runs count: the problem was met under contest rules.
const IN_CONTEST = new Set(["CONTESTANT", "VIRTUAL", "OUT_OF_COMPETITION"])
// Verdicts that say nothing about the idea behind the solution.
const NOT_A_TRY = new Set(["COMPILATION_ERROR", "SKIPPED", "TESTING"])
const GYM = 100000

export function findMissedProblems(
  submissions: CfSubmission[],
  ratedContests: { contestId: number; at: number }[],
  problems: ContestProblem[],
  level: number | null
): MissedProblem[] {
  // Div. 1 and Div. 2 share problems under different ids, so match by name.
  const solved = new Set<string>()
  const contests = new Map<number, number | null>(ratedContests.map((c) => [c.contestId, c.at]))
  const tries = new Map<string, number>()
  const met = new Map<string, ContestProblem>()

  for (const s of submissions) {
    const { name, contestId, index, rating } = s.problem ?? {}
    if (!name || !contestId || !index) continue
    if (s.verdict === "OK") solved.add(name)
    if (contestId >= GYM || !IN_CONTEST.has(s.author?.participantType ?? "")) continue
    contests.set(contestId, contests.get(contestId) ?? s.creationTimeSeconds)
    if (s.verdict !== "OK" && s.verdict && !NOT_A_TRY.has(s.verdict)) {
      tries.set(name, (tries.get(name) ?? 0) + 1)
      met.set(name, { contestId, index, name, rating: rating ?? null })
    }
  }

  const top = (level ?? STARTING_LEVEL) + REACH
  for (const p of problems) {
    // A new contest's problems have no rating for a few days. Without one we
    // cannot tell whether an untouched problem is in reach.
    if (contests.has(p.contestId) && p.rating !== null) met.set(p.name, met.get(p.name)?.rating ? met.get(p.name)! : p)
  }

  return [...met.values()]
    .filter((p) => !solved.has(p.name) && (p.rating === null || p.rating <= top))
    .map((p) => ({ p, tries: tries.get(p.name) ?? 0, at: contests.get(p.contestId) ?? 0 }))
    // Easiest first; then the ones they fought with; then the most recent.
    .sort((a, b) => (a.p.rating ?? top) - (b.p.rating ?? top) || Number(b.tries > 0) - Number(a.tries > 0) || (b.at ?? 0) - (a.at ?? 0))
    .map(({ p, tries, at }) => ({
      name: p.name,
      url: `https://codeforces.com/contest/${p.contestId}/problem/${p.index}`,
      rating: p.rating,
      tries,
      contestDate: at ? new Date(at * 1000).toISOString() : null,
    }))
}

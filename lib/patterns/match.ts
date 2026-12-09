import type { Catalog } from "./types"

export interface MatchableProblem {
  id: string
  name: string
  link: string | null
  platform: string | null
  nextReviewDate: Date | null
  lastRating: number | null
  isStarred: boolean
}

export interface PatternProgressLike {
  nextReviewDate: Date | null
  lastRating: number | null
}

const SLUG_RE = /leetcode\.com\/problems\/([^/?#]+)/

export function extractLeetcodeSlug(link: string | null | undefined): string | null {
  if (!link) return null
  const m = link.match(SLUG_RE)
  return m ? m[1] : null
}

export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "")
}

/**
 * Name matching is a fallback for LeetCode problems added by hand without a
 * link. A problem whose link or platform says it is from somewhere else must
 * never match by name: Codeforces has its own "Reverse String", "Permutations"
 * and "Bus Routes", which were being filed under LeetCode patterns.
 */
export function canMatchByName(p: { link?: string | null; platform?: string | null }): boolean {
  const link = p.link?.trim()
  if (link && !/leetcode\.com/i.test(link)) return false
  const platform = p.platform?.trim().toLowerCase()
  return !platform || platform === "leetcode"
}

export function buildProblemIndex(problems: MatchableProblem[]): {
  bySlug: Map<string, MatchableProblem>
  byName: Map<string, MatchableProblem>
} {
  const bySlug = new Map<string, MatchableProblem>()
  const byName = new Map<string, MatchableProblem>()
  for (const p of problems) {
    const slug = extractLeetcodeSlug(p.link)
    if (slug && !bySlug.has(slug)) bySlug.set(slug, p)
    const key = normalizeName(p.name)
    if (key && canMatchByName(p) && !byName.has(key)) byName.set(key, p)
  }
  return { bySlug, byName }
}

/**
 * Reverse of the catalog->Problem lookup buildPatternView does: given one
 * solved problem, which catalog pattern(s) does it belong to. A problem can
 * match more than one pattern if the same slug/name is listed under several
 * pattern buckets in the catalog — all matches are returned so a review
 * credits every pattern it's genuine recall evidence for.
 */
export function findPatternsForProblem(
  catalog: Catalog,
  problem: Pick<MatchableProblem, "link" | "name"> & { platform?: string | null }
): string[] {
  const slug = extractLeetcodeSlug(problem.link)
  const nameKey = canMatchByName(problem) ? normalizeName(problem.name) : null
  const ids: string[] = []
  for (const pat of catalog.patterns) {
    const hit = pat.problems.some((cp) => (slug && cp.slug === slug) || (nameKey !== null && normalizeName(cp.name) === nameKey))
    if (hit) ids.push(pat.id)
  }
  return ids
}

export interface CatalogProblemView {
  name: string
  slug: string
  url: string
  difficulty: string
  status: "solved" | "not-solved"
  due: boolean
  struggling: boolean
  problemId: string | null
}

export interface PatternView {
  id: string
  name: string
  total: number
  solved: number
  due: number
  struggling: number
  problems: CatalogProblemView[]
}

export function buildPatternView(
  catalog: Catalog,
  problems: MatchableProblem[],
  patternProgress: Map<string, PatternProgressLike>,
  now: Date
): PatternView[] {
  const { bySlug, byName } = buildProblemIndex(problems)

  return catalog.patterns.map((pat) => {
    let solved = 0
    let due = 0
    let struggling = 0

    // Non-starred problems no longer carry their own FSRS state (that's on
    // PatternProgress now); a starred match keeps its individually-tracked
    // due/struggling flag regardless of the pattern's aggregate state.
    const progress = patternProgress.get(pat.id)
    const patternDue = progress?.nextReviewDate != null && progress.nextReviewDate <= now
    const patternStruggling = progress?.lastRating === 1

    const views: CatalogProblemView[] = pat.problems.map((cp) => {
      const match = bySlug.get(cp.slug) ?? byName.get(normalizeName(cp.name)) ?? null
      if (!match) {
        return { ...cp, status: "not-solved", due: false, struggling: false, problemId: null }
      }
      const isDue = match.isStarred ? match.nextReviewDate != null && match.nextReviewDate <= now : patternDue
      const isStruggling = match.isStarred ? match.lastRating === 1 : patternStruggling
      solved++
      if (isDue) due++
      if (isStruggling) struggling++
      return {
        ...cp,
        status: "solved",
        due: isDue,
        struggling: isStruggling,
        problemId: match.id,
      }
    })

    return { id: pat.id, name: pat.name, total: pat.problems.length, solved, due, struggling, problems: views }
  })
}

export interface PatternBuckets {
  due: CatalogProblemView[]
  inProgress: CatalogProblemView[]
  notSolved: CatalogProblemView[]
}

/**
 * Splits a pattern's problems into the three buckets the focused practice view
 * renders: solved-and-due (review now), solved-but-not-due (in progress), and
 * not-yet-solved (suggestions).
 */
export function splitPatternProblems(pattern: PatternView): PatternBuckets {
  const due: CatalogProblemView[] = []
  const inProgress: CatalogProblemView[] = []
  const notSolved: CatalogProblemView[] = []
  for (const p of pattern.problems) {
    if (p.status === "not-solved") notSolved.push(p)
    else if (p.due) due.push(p)
    else inProgress.push(p)
  }
  return { due, inProgress, notSolved }
}

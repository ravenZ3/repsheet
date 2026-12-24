import type { Catalog } from "@/lib/patterns/types"
import { buildPatternView, canMatchByName, extractLeetcodeSlug, normalizeName, splitPatternProblems, type MatchableProblem } from "@/lib/patterns/match"

/**
 * The global review queue, shared by the review page, the dashboard counters
 * and the extension badge so all three agree on what "due" means.
 *
 * Three sources, in this order:
 *  1. Patterns. A catalog pattern is due when its PatternProgress row is due,
 *     or when the user has solved problems in it but never reviewed it (no row
 *     yet). One representative problem stands in for the pattern; rating it
 *     schedules the pattern (see app/review/mark/route.ts).
 *  2. Starred problems, which keep their own per-problem schedule.
 *  3. Standalone problems: anything that matches no catalog pattern (every
 *     Codeforces problem, LeetCode problems outside the catalog). The mark
 *     route schedules these per problem, so the queue reads that schedule.
 *
 * Before this, sources 1 (new patterns) and 3 were missing, so a new user who
 * imported thousands of problems was told "All done for today".
 */

export interface QueueProblem extends MatchableProblem {
  lastReview: Date | null
}

export interface ProgressRow {
  patternId: string
  nextReviewDate: Date | null
  lastRating: number | null
}

export type QueueEntry =
  | { problemId: string; kind: "pattern"; patternName: string }
  | { problemId: string; kind: "starred" }
  | { problemId: string; kind: "problem" }

export interface Suggestion {
  name: string
  url: string
  difficulty: string
}

export interface GlobalQueue {
  /** Every due entry, in review order. Slice it to the daily limit to show. */
  entries: QueueEntry[]
  /** Unsolved problems from due patterns, offered as practice ideas. */
  suggestions: Suggestion[]
}

const isDue = (d: Date | null, dueBy: Date) => d != null && d <= dueBy

/** `dueBy` is the end of the user's day, so a problem is due any time on its date. */
export function buildGlobalQueue(
  catalog: Catalog,
  problems: QueueProblem[],
  progressRows: ProgressRow[],
  dueBy: Date
): GlobalQueue {
  const progress = new Map(progressRows.map((r) => [r.patternId, r]))
  const views = buildPatternView(catalog, problems, progress, dueBy)
  const byId = new Map(problems.map((p) => [p.id, p]))

  // Every problem that belongs to at least one catalog pattern.
  const matched = new Set<string>()
  for (const v of views) for (const cp of v.problems) if (cp.problemId) matched.add(cp.problemId)

  // 1. Due patterns: overdue first (oldest first), then never-reviewed ones.
  const duePatterns = views
    .filter((v) => v.solved > 0)
    .map((v) => ({ view: v, row: progress.get(v.id) }))
    .filter(({ row }) => !row || row.nextReviewDate == null || isDue(row.nextReviewDate, dueBy))
    .sort((a, b) => {
      const at = a.row?.nextReviewDate?.getTime() ?? Infinity
      const bt = b.row?.nextReviewDate?.getTime() ?? Infinity
      return at - bt
    })

  const entries: QueueEntry[] = []
  const suggestions: Suggestion[] = []
  const shown = new Map<string, Extract<QueueEntry, { kind: "pattern" }>>()

  for (const { view } of duePatterns) {
    const { due, inProgress, notSolved } = splitPatternProblems(view)
    // Most recently reviewed solved problem in the pattern: the closest proxy
    // for "what did I last reinforce here".
    const candidate = [...due, ...inProgress]
      .map((cv) => (cv.problemId ? byId.get(cv.problemId) : undefined))
      .filter((p): p is QueueProblem => p != null && !p.isStarred)
      .sort((a, b) => (b.lastReview?.getTime() ?? 0) - (a.lastReview?.getTime() ?? 0))[0]
    if (candidate) {
      // One problem can represent several patterns. Rating it schedules all of
      // them, so show one card with a merged label.
      const existing = shown.get(candidate.id)
      if (existing) {
        existing.patternName = `${existing.patternName} + ${view.name}`
      } else {
        const entry = { problemId: candidate.id, kind: "pattern" as const, patternName: view.name }
        shown.set(candidate.id, entry)
        entries.push(entry)
      }
    }
    if (notSolved[0]) {
      suggestions.push({ name: notSolved[0].name, url: notSolved[0].url, difficulty: notSolved[0].difficulty })
    }
  }

  // 2. Starred problems on their own schedule.
  const byDate = (a: QueueProblem, b: QueueProblem) =>
    (a.nextReviewDate?.getTime() ?? 0) - (b.nextReviewDate?.getTime() ?? 0)
  for (const p of problems.filter((p) => p.isStarred && isDue(p.nextReviewDate, dueBy)).sort(byDate)) {
    entries.push({ problemId: p.id, kind: "starred" })
  }

  // 3. Standalone problems on their own schedule.
  for (const p of problems
    .filter((p) => !p.isStarred && !matched.has(p.id) && isDue(p.nextReviewDate, dueBy))
    .sort(byDate)) {
    entries.push({ problemId: p.id, kind: "problem" })
  }

  return { entries, suggestions }
}

/**
 * Due-today and backlog numbers for a daily limit, shared by every counter.
 * `totalDue` is what is still due now: problems already reviewed today have
 * left it, so they only use up the limit.
 */
export function dueCounts(totalDue: number, reviewedToday: number, limit: number) {
  const dueToday = limit > 0 ? Math.min(totalDue, Math.max(0, limit - reviewedToday)) : totalDue
  return { totalDue, dueToday, backlog: totalDue - dueToday }
}

/**
 * The next review date a user should see for each problem. A non-starred
 * problem in a catalog pattern is reviewed through the pattern, so its date is
 * the earliest next review among its patterns; a pattern with no progress yet
 * is due now. Starred and standalone problems keep their own date.
 */
export function displayNextReview<T extends Pick<QueueProblem, "id" | "name" | "link" | "platform" | "isStarred" | "nextReviewDate">>(
  catalog: Catalog,
  problems: T[],
  progressRows: Pick<ProgressRow, "patternId" | "nextReviewDate">[],
  now: Date
): T[] {
  const bySlug = new Map<string, string[]>()
  const byName = new Map<string, string[]>()
  const add = (m: Map<string, string[]>, k: string, id: string) => m.set(k, [...(m.get(k) ?? []), id])
  for (const pat of catalog.patterns) {
    for (const cp of pat.problems) {
      if (cp.slug) add(bySlug, cp.slug, pat.id)
      add(byName, normalizeName(cp.name), pat.id)
    }
  }
  const progress = new Map(progressRows.map((r) => [r.patternId, r.nextReviewDate]))

  return problems.map((p) => {
    if (p.isStarred) return p
    const slug = extractLeetcodeSlug(p.link)
    const ids = new Set([
      ...(slug ? bySlug.get(slug) ?? [] : []),
      ...(canMatchByName(p) ? byName.get(normalizeName(p.name)) ?? [] : []),
    ])
    if (ids.size === 0) return p
    let next: Date | null = null
    for (const id of ids) {
      const d = progress.has(id) ? progress.get(id) ?? now : now
      if (!next || d < next) next = d
    }
    return { ...p, nextReviewDate: next }
  })
}

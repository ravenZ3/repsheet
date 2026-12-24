import { describe, it, expect } from "vitest"
import { buildGlobalQueue, displayNextReview, dueCounts, type QueueProblem, type ProgressRow } from "./reviewQueue"
import type { Catalog } from "./patterns/types"

const NOW = new Date("2026-12-09T12:00:00Z")
const PAST = new Date("2026-12-01T00:00:00Z")
const FUTURE = new Date("2026-12-20T00:00:00Z")

const catalog: Catalog = {
  source: "test",
  generatedAt: "",
  patterns: [
    {
      id: "hashing",
      name: "Hashing",
      problems: [
        { name: "Two Sum", slug: "two-sum", url: "https://leetcode.com/problems/two-sum/", difficulty: "Easy" },
        { name: "Group Anagrams", slug: "group-anagrams", url: "https://leetcode.com/problems/group-anagrams/", difficulty: "Medium" },
      ],
    },
    {
      id: "graphs",
      name: "Graphs",
      problems: [
        { name: "Number of Islands", slug: "number-of-islands", url: "https://leetcode.com/problems/number-of-islands/", difficulty: "Medium" },
      ],
    },
  ],
}

let seq = 0
function problem(overrides: Partial<QueueProblem> = {}): QueueProblem {
  seq++
  return {
    id: `p${seq}`,
    name: `Problem ${seq}`,
    link: `https://codeforces.com/contest/${seq}/problem/A`,
    platform: "Codeforces",
    nextReviewDate: PAST,
    lastRating: null,
    isStarred: false,
    lastReview: null,
    ...overrides,
  }
}

const twoSum = (o: Partial<QueueProblem> = {}) =>
  problem({ name: "Two Sum", link: "https://leetcode.com/problems/two-sum/", platform: "LeetCode", ...o })

describe("buildGlobalQueue", () => {
  it("queues a never-reviewed pattern for a brand-new user", () => {
    const ts = twoSum()
    const { entries, suggestions } = buildGlobalQueue(catalog, [ts], [], NOW)
    expect(entries).toEqual([{ problemId: ts.id, kind: "pattern", patternName: "Hashing" }])
    expect(suggestions.map((s) => s.name)).toEqual(["Group Anagrams"])
  })

  it("does not queue a pattern whose progress is scheduled in the future", () => {
    const rows: ProgressRow[] = [{ patternId: "hashing", nextReviewDate: FUTURE, lastRating: 3 }]
    expect(buildGlobalQueue(catalog, [twoSum()], rows, NOW).entries).toEqual([])
  })

  it("puts overdue patterns before never-reviewed ones", () => {
    const ts = twoSum()
    const islands = problem({ name: "Number of Islands", link: "https://leetcode.com/problems/number-of-islands/" })
    const rows: ProgressRow[] = [{ patternId: "graphs", nextReviewDate: PAST, lastRating: 3 }]
    const ids = buildGlobalQueue(catalog, [ts, islands], rows, NOW).entries.map((e) => e.problemId)
    expect(ids).toEqual([islands.id, ts.id])
  })

  it("queues due problems that match no pattern, such as Codeforces", () => {
    const cfOld = problem({ nextReviewDate: new Date("2026-11-01") })
    const cfNew = problem({ nextReviewDate: PAST })
    const cfLater = problem({ nextReviewDate: FUTURE })
    const { entries } = buildGlobalQueue(catalog, [cfNew, cfLater, cfOld], [], NOW)
    expect(entries).toEqual([
      { problemId: cfOld.id, kind: "problem" },
      { problemId: cfNew.id, kind: "problem" },
    ])
  })

  it("ignores a pattern-matched problem's own schedule", () => {
    // The pattern governs it: scheduled in the future, so nothing is due even
    // though the problem's own date is past.
    const rows: ProgressRow[] = [{ patternId: "hashing", nextReviewDate: FUTURE, lastRating: 3 }]
    expect(buildGlobalQueue(catalog, [twoSum({ nextReviewDate: PAST })], rows, NOW).entries).toEqual([])
  })

  it("lists due starred problems once, as starred", () => {
    const starred = twoSum({ isStarred: true })
    const { entries } = buildGlobalQueue(catalog, [starred], [], NOW)
    expect(entries).toEqual([{ problemId: starred.id, kind: "starred" }])
  })

  it("orders patterns, then starred, then standalone", () => {
    const ts = twoSum()
    const star = problem({ isStarred: true })
    const cf = problem()
    const kinds = buildGlobalQueue(catalog, [cf, star, ts], [], NOW).entries.map((e) => e.kind)
    expect(kinds).toEqual(["pattern", "starred", "problem"])
  })

  it("merges labels when one problem represents two patterns", () => {
    const shared: Catalog = {
      ...catalog,
      patterns: [
        catalog.patterns[0],
        { id: "arrays", name: "Arrays", problems: [catalog.patterns[0].problems[0]] },
      ],
    }
    const ts = twoSum()
    expect(buildGlobalQueue(shared, [ts], [], NOW).entries).toEqual([
      { problemId: ts.id, kind: "pattern", patternName: "Hashing + Arrays" },
    ])
  })
})

describe("dueCounts", () => {
  it("caps due today at the limit and puts the rest in the backlog", () => {
    expect(dueCounts(3002, 0, 20)).toEqual({ totalDue: 3002, dueToday: 20, backlog: 2982 })
  })
  it("uses up the limit with reviews already done today", () => {
    expect(dueCounts(30, 5, 20)).toEqual({ totalDue: 30, dueToday: 15, backlog: 15 })
    expect(dueCounts(30, 25, 20)).toEqual({ totalDue: 30, dueToday: 0, backlog: 30 })
  })
  it("still counts what is left when everything fits in the limit", () => {
    expect(dueCounts(5, 5, 20)).toEqual({ totalDue: 5, dueToday: 5, backlog: 0 })
  })
  it("treats a zero limit as unlimited", () => {
    expect(dueCounts(7, 0, 0)).toEqual({ totalDue: 7, dueToday: 7, backlog: 0 })
  })
})

describe("displayNextReview", () => {
  const twoSum = () => problem({ name: "Two Sum", link: "https://leetcode.com/problems/two-sum/", nextReviewDate: PAST })

  it("shows the pattern's date for a pattern problem", () => {
    const [p] = displayNextReview(catalog, [twoSum()], [{ patternId: "hashing", nextReviewDate: FUTURE }], NOW)
    expect(p.nextReviewDate).toEqual(FUTURE)
  })

  it("treats a pattern with no progress as due now", () => {
    const [p] = displayNextReview(catalog, [problem({ name: "Two Sum", link: null, platform: "LeetCode", nextReviewDate: FUTURE })], [], NOW)
    expect(p.nextReviewDate).toEqual(NOW)
  })

  it("keeps the problem's own date when starred or outside the catalog", () => {
    const starred = { ...twoSum(), isStarred: true }
    const cf = problem({ nextReviewDate: FUTURE })
    const out = displayNextReview(catalog, [starred, cf], [{ patternId: "hashing", nextReviewDate: NOW }], NOW)
    expect(out.map((p) => p.nextReviewDate)).toEqual([PAST, FUTURE])
  })
})

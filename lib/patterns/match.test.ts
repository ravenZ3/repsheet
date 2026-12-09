import { describe, it, expect } from "vitest"
import { extractLeetcodeSlug, normalizeName, buildProblemIndex, buildPatternView, splitPatternProblems, canMatchByName, findPatternsForProblem } from "./match"
import type { MatchableProblem, PatternProgressLike } from "./match"
import type { Catalog } from "./types"

const EMPTY_PROGRESS = new Map<string, PatternProgressLike>()

describe("extractLeetcodeSlug", () => {
  it("extracts slug with trailing slash", () => {
    expect(extractLeetcodeSlug("https://leetcode.com/problems/two-sum/")).toBe("two-sum")
  })
  it("extracts slug without trailing slash", () => {
    expect(extractLeetcodeSlug("https://leetcode.com/problems/two-sum")).toBe("two-sum")
  })
  it("extracts slug with /description suffix", () => {
    expect(extractLeetcodeSlug("https://leetcode.com/problems/4sum-ii/description/")).toBe("4sum-ii")
  })
  it("ignores query strings", () => {
    expect(extractLeetcodeSlug("https://leetcode.com/problems/two-sum/?envType=list")).toBe("two-sum")
  })
  it("returns null for non-leetcode links", () => {
    expect(extractLeetcodeSlug("https://codeforces.com/problemset/problem/1/A")).toBeNull()
  })
  it("returns null for null/empty", () => {
    expect(extractLeetcodeSlug(null)).toBeNull()
    expect(extractLeetcodeSlug("")).toBeNull()
  })
})

describe("normalizeName", () => {
  it("lowercases and strips punctuation/whitespace", () => {
    expect(normalizeName("Insert Delete GetRandom O(1)")).toBe("insertdeletegetrandomo1")
  })
  it("matches across spacing differences", () => {
    expect(normalizeName("Two  Sum")).toBe(normalizeName("two sum"))
  })
})

describe("buildProblemIndex", () => {
  const problems: MatchableProblem[] = [
    { id: "a", name: "Two Sum", link: "https://leetcode.com/problems/two-sum/", platform: "leetcode", nextReviewDate: null, lastRating: null, isStarred: false },
    { id: "b", name: "Group Anagrams", link: null, platform: "leetcode", nextReviewDate: null, lastRating: null, isStarred: false },
    { id: "c", name: "Watermelon", link: "https://codeforces.com/x", platform: "codeforces", nextReviewDate: null, lastRating: null, isStarred: false },
  ]
  it("indexes leetcode problems by slug", () => {
    const idx = buildProblemIndex(problems)
    expect(idx.bySlug.get("two-sum")?.id).toBe("a")
  })
  it("indexes all problems by normalized name", () => {
    const idx = buildProblemIndex(problems)
    expect(idx.byName.get(normalizeName("Group Anagrams"))?.id).toBe("b")
  })
  it("does not index non-leetcode links by slug", () => {
    const idx = buildProblemIndex(problems)
    expect(idx.bySlug.has("x")).toBe(false)
  })
  it("never name-matches a problem from another platform", () => {
    const idx = buildProblemIndex(problems)
    expect(idx.byName.has(normalizeName("Watermelon"))).toBe(false)
  })
})

describe("canMatchByName", () => {
  it.each([
    [{ link: null, platform: "LeetCode" }, true],
    [{ link: "", platform: null }, true],
    [{ link: "https://leetcode.com/problems/two-sum/", platform: "LeetCode" }, true],
    [{ link: "https://codeforces.com/contest/1/problem/A", platform: "Codeforces" }, false],
    [{ link: null, platform: "Codeforces" }, false],
    [{ link: "https://atcoder.jp/x", platform: null }, false],
  ])("%j -> %s", (p, ok) => {
    expect(canMatchByName(p)).toBe(ok)
  })
})

describe("findPatternsForProblem", () => {
  it("does not file a Codeforces problem under a LeetCode pattern with the same name", () => {
    const cf = { name: "Group Anagrams", link: "https://codeforces.com/contest/9/problem/A", platform: "Codeforces" }
    expect(findPatternsForProblem(catalog, cf)).toEqual([])
    expect(findPatternsForProblem(catalog, { name: "Group Anagrams", link: null, platform: "LeetCode" })).toEqual(["sliding-window"])
  })
})

const NOW = new Date("2026-06-28T12:00:00.000Z")
const PAST = new Date("2026-06-20T00:00:00.000Z")
const FUTURE = new Date("2026-07-10T00:00:00.000Z")

const catalog: Catalog = {
  source: "test",
  generatedAt: NOW.toISOString(),
  patterns: [
    {
      id: "sliding-window",
      name: "Sliding Window",
      problems: [
        { name: "Two Sum", slug: "two-sum", url: "https://leetcode.com/problems/two-sum/", difficulty: "Easy" },
        { name: "Group Anagrams", slug: "group-anagrams", url: "https://leetcode.com/problems/group-anagrams/", difficulty: "Medium" },
        { name: "First Missing Positive", slug: "first-missing-positive", url: "https://leetcode.com/problems/first-missing-positive/", difficulty: "Hard" },
      ],
    },
  ],
}

describe("buildPatternView", () => {
  it("marks a slug-matched problem solved, due when nextReviewDate is past (starred: own FSRS state)", () => {
    const view = buildPatternView(catalog, [
      { id: "p1", name: "Two Sum", link: "https://leetcode.com/problems/two-sum/", platform: "leetcode", nextReviewDate: PAST, lastRating: 3, isStarred: true },
    ], EMPTY_PROGRESS, NOW)
    const p = view[0].problems.find((x) => x.slug === "two-sum")!
    expect(p.status).toBe("solved")
    expect(p.due).toBe(true)
    expect(p.problemId).toBe("p1")
  })

  it("does not mark due when nextReviewDate is in the future (starred)", () => {
    const view = buildPatternView(catalog, [
      { id: "p1", name: "Two Sum", link: "https://leetcode.com/problems/two-sum/", platform: "leetcode", nextReviewDate: FUTURE, lastRating: 3, isStarred: true },
    ], EMPTY_PROGRESS, NOW)
    expect(view[0].problems.find((x) => x.slug === "two-sum")!.due).toBe(false)
  })

  it("marks struggling when lastRating is 1 (starred)", () => {
    const view = buildPatternView(catalog, [
      { id: "p1", name: "Two Sum", link: "https://leetcode.com/problems/two-sum/", platform: "leetcode", nextReviewDate: PAST, lastRating: 1, isStarred: true },
    ], EMPTY_PROGRESS, NOW)
    const p = view[0].problems.find((x) => x.slug === "two-sum")!
    expect(p.struggling).toBe(true)
    expect(p.due).toBe(true)
  })

  it("falls back to normalized-name match when link is missing", () => {
    const view = buildPatternView(catalog, [
      { id: "p2", name: "Group Anagrams", link: null, platform: "leetcode", nextReviewDate: null, lastRating: null, isStarred: false },
    ], EMPTY_PROGRESS, NOW)
    expect(view[0].problems.find((x) => x.slug === "group-anagrams")!.status).toBe("solved")
  })

  it("marks unmatched catalog problems not-solved", () => {
    const view = buildPatternView(catalog, [], EMPTY_PROGRESS, NOW)
    const p = view[0].problems.find((x) => x.slug === "first-missing-positive")!
    expect(p.status).toBe("not-solved")
    expect(p.problemId).toBeNull()
  })

  it("aggregates per-pattern counts (starred)", () => {
    const view = buildPatternView(catalog, [
      { id: "p1", name: "Two Sum", link: "https://leetcode.com/problems/two-sum/", platform: "leetcode", nextReviewDate: PAST, lastRating: 1, isStarred: true },
    ], EMPTY_PROGRESS, NOW)
    expect(view[0]).toMatchObject({ total: 3, solved: 1, due: 1, struggling: 1 })
  })

  it("non-starred problems derive due/struggling from the pattern's PatternProgress, not their own fields", () => {
    const progress = new Map<string, PatternProgressLike>([
      ["sliding-window", { nextReviewDate: PAST, lastRating: 1 }],
    ])
    const view = buildPatternView(catalog, [
      // Own nextReviewDate is in the future, but the pattern itself is due —
      // a non-starred problem should follow the pattern, not its own fields.
      { id: "p1", name: "Two Sum", link: "https://leetcode.com/problems/two-sum/", platform: "leetcode", nextReviewDate: FUTURE, lastRating: 3, isStarred: false },
    ], progress, NOW)
    const p = view[0].problems.find((x) => x.slug === "two-sum")!
    expect(p.due).toBe(true)
    expect(p.struggling).toBe(true)
  })
})

describe("splitPatternProblems", () => {
  it("buckets problems into due, in-progress, and not-solved", () => {
    const FUTURE = new Date(NOW.getTime() + 86400000)
    const view = buildPatternView(catalog, [
      // solved + due (past review date)
      { id: "p1", name: "Two Sum", link: "https://leetcode.com/problems/two-sum/", platform: "leetcode", nextReviewDate: PAST, lastRating: 3, isStarred: true },
      // solved + not due (future review date) -> in progress
      { id: "p2", name: "Group Anagrams", link: "https://leetcode.com/problems/group-anagrams/", platform: "leetcode", nextReviewDate: FUTURE, lastRating: 3, isStarred: true },
    ], EMPTY_PROGRESS, NOW)
    const buckets = splitPatternProblems(view[0])
    expect(buckets.due.map((p) => p.slug)).toContain("two-sum")
    expect(buckets.inProgress.map((p) => p.slug)).toContain("group-anagrams")
    expect(buckets.notSolved.map((p) => p.slug)).toContain("first-missing-positive")
    expect(buckets.due.length + buckets.inProgress.length + buckets.notSolved.length).toBe(view[0].total)
  })
})

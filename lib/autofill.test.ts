import { describe, it, expect } from "vitest"
import { resolveAutofillTarget, mapAutofillResult, extractLeetcodeSlugFromUrl } from "./autofill"

const lc = (identifier: string) => ({ ok: true, endpoint: "/api/leetcode", identifier })
const cf = (identifier: string) => ({ ok: true, endpoint: "/api/codeforces", identifier })

describe("resolveAutofillTarget", () => {
  it.each([
    ["two-sum", lc("two-sum")],
    ["1", lc("1")],
    // Regression: the old check sent any multi-digit number to Codeforces.
    ["15", lc("15")],
    ["2025", lc("2025")],
    ["Two Sum", lc("two-sum")],
    ["  Valid Parentheses! ", lc("valid-parentheses")],
    ["https://leetcode.com/problems/two-sum/", lc("two-sum")],
    ["https://leetcode.com/problems/two-sum/description/?envType=list", lc("two-sum")],
    ["leetcode.com/problems/3sum", lc("3sum")],
    ["https://leetcode.com/contest/weekly-contest-400/problems/minimum-chairs/", lc("minimum-chairs")],
  ])("sends %j to LeetCode", (input, expected) => {
    expect(resolveAutofillTarget(input)).toEqual(expected)
  })

  it.each([
    ["4A", cf("4A")],
    ["1850b", cf("1850b")],
    ["1850B1", cf("1850B1")],
    ["https://codeforces.com/contest/1850/problem/B", cf("https://codeforces.com/contest/1850/problem/B")],
    ["https://codeforces.com/problemset/problem/4/A", cf("https://codeforces.com/problemset/problem/4/A")],
    ["https://codeforces.com/gym/104114/problem/C", cf("https://codeforces.com/gym/104114/problem/C")],
  ])("sends %j to Codeforces", (input, expected) => {
    expect(resolveAutofillTarget(input)).toEqual(expected)
  })

  it.each([
    ["", "Enter a LeetCode or Codeforces problem first"],
    ["   ", "Enter a LeetCode or Codeforces problem first"],
    ["!!!", "Enter a LeetCode or Codeforces problem first"],
    ["https://atcoder.jp/contests/abc300/tasks/abc300_a", "Auto-fill works with LeetCode and Codeforces links"],
    ["https://leetcode.com/problemset/", "Couldn't find a problem in that LeetCode link"],
  ])("rejects %j with a clear message", (input, error) => {
    expect(resolveAutofillTarget(input)).toEqual({ ok: false, error })
  })
})

describe("extractLeetcodeSlugFromUrl", () => {
  it("reads explore-card links", () => {
    expect(
      extractLeetcodeSlugFromUrl("https://leetcode.com/explore/learn/card/array/511/problems/pivot-index/")
    ).toBe("pivot-index")
  })
})

describe("mapAutofillResult", () => {
  it("maps a LeetCode answer", () => {
    expect(
      mapAutofillResult({
        title: "Two Sum",
        titleSlug: "two-sum",
        difficulty: "Easy",
        topicTags: [{ name: "Array" }, { name: "Hash Table" }],
      })
    ).toEqual({
      name: "Two Sum",
      platform: "LeetCode",
      link: "https://leetcode.com/problems/two-sum/",
      difficulty: "Easy",
      category: "Array, Hash Table",
    })
  })

  it("maps a Codeforces answer and drops internal * tags", () => {
    expect(
      mapAutofillResult({
        title: "Watermelon",
        link: "https://codeforces.com/contest/4/problem/A",
        platform: "Codeforces",
        difficulty: "Easy",
        tags: ["brute force", "math", "*special"],
      })
    ).toEqual({
      name: "Watermelon",
      platform: "Codeforces",
      link: "https://codeforces.com/contest/4/problem/A",
      difficulty: "Easy",
      category: "brute force, math",
    })
  })

  it("falls back to Medium for an unknown difficulty", () => {
    expect(mapAutofillResult({ title: "X", difficulty: "Insane" }).difficulty).toBe("Medium")
  })
})

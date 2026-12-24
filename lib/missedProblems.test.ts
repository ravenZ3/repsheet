import { describe, it, expect } from "vitest"
import type { CfSubmission } from "./codeforcesSync"
import { findMissedProblems, type ContestProblem } from "./missedProblems"

const at = 1_750_000_000
const problem = (index: string, rating: number | null, contestId = 1): ContestProblem => ({ contestId, index, name: `P${contestId}${index}`, rating })
const sub = (p: ContestProblem, verdict: string, participantType = "CONTESTANT", creationTimeSeconds = at): CfSubmission => ({
  id: 1, verdict, creationTimeSeconds, author: { participantType },
  problem: { name: p.name, contestId: p.contestId, index: p.index, rating: p.rating ?? undefined },
})
const [a, b, c, d] = [problem("A", 800), problem("B", 1000), problem("C", 1200), problem("D", 1900)]
const names = (subs: CfSubmission[], problems = [a, b, c, d], level: number | null = 1000) =>
  findMissedProblems(subs, [{ contestId: 1, at }], problems, level).map((m) => m.name)

describe("findMissedProblems", () => {
  it("lists unsolved contest problems in reach, easiest first", () => {
    expect(names([sub(a, "OK")])).toEqual(["P1B", "P1C"])
  })
  it("drops a problem once it is solved, whether live or later", () => {
    expect(names([sub(a, "OK"), sub(b, "OK", "PRACTICE")])).toEqual(["P1C"])
  })
  it("counts a solve of the same problem in the other division", () => {
    const twin = { ...b, contestId: 2, index: "A" }
    expect(names([sub(a, "OK"), sub(twin, "OK")])).toEqual(["P1C"])
  })
  it("counts only real tries made during the contest", () => {
    const [missed] = findMissedProblems(
      [sub(b, "WRONG_ANSWER"), sub(b, "TIME_LIMIT_EXCEEDED"), sub(b, "COMPILATION_ERROR"), sub(b, "WRONG_ANSWER", "PRACTICE")],
      [{ contestId: 1, at }], [b], 1000)
    expect(missed.tries).toBe(2)
  })
  it("puts problems they tried before untouched ones of the same rating", () => {
    const e = problem("E", 1000)
    expect(names([sub(e, "WRONG_ANSWER")], [b, e])).toEqual(["P1E", "P1B"])
  })
  it("ignores contests they never entered, and practice", () => {
    expect(names([sub(problem("A", 900, 7), "WRONG_ANSWER", "PRACTICE")], [problem("A", 900, 7)])).toEqual([])
  })
  it("includes virtual contests", () => {
    const [x, y] = [problem("A", 800, 5), problem("B", 900, 5)]
    expect(names([sub(x, "OK", "VIRTUAL")], [x, y])).toEqual(["P5B"])
  })
  it("keeps a tried problem that has no rating yet, but not an untouched one", () => {
    const [x, y] = [problem("B", null), problem("C", null)]
    expect(names([sub(x, "WRONG_ANSWER")], [x, y])).toEqual(["P1B"])
  })
  it("uses the published rating once there is one", () => {
    const [missed] = findMissedProblems([sub({ ...b, rating: null }, "WRONG_ANSWER")], [{ contestId: 1, at }], [b], 1000)
    expect(missed.rating).toBe(1000)
  })
  it("starts low for people with no rating", () => {
    expect(names([], [a, b, c, d], null)).toEqual(["P1A", "P1B"])
  })
})

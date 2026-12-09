import { describe, it, expect } from "vitest"
import { daysSince, describeNextReview, dueLabel } from "./nextReview"

const now = new Date(2026, 11, 9, 22, 0)
const at = (days: number, hour = 9) => new Date(2026, 11, 9 + days, hour)

describe("describeNextReview", () => {
  it.each([
    [new Date(2026, 11, 9, 22, 10), "Back in 10 minutes"],
    [new Date(2026, 11, 9, 22, 0, 20), "Back in 1 minute"],
    [new Date(2026, 11, 9, 23, 50), "Back in 2 hours"],
    [at(-2), "Back in 1 minute"],
    [at(1, 1), "Next review tomorrow"],
    [at(3), "Next review in 3 days"],
    [at(29), "Next review in 29 days"],
    [at(31), "Next review in 1 month"],
    [at(95), "Next review in 3 months"],
    [at(400), "Next review in 1 year"],
  ])("%s -> %s", (date, text) => {
    expect(describeNextReview(date, now)).toBe(text)
  })

  it("accepts ISO strings and ignores missing or bad dates", () => {
    expect(describeNextReview(at(3).toISOString(), now)).toBe("Next review in 3 days")
    expect(describeNextReview(null, now)).toBeNull()
    expect(describeNextReview("nope", now)).toBeNull()
  })
})

describe("dueLabel and daysSince", () => {
  const evening = new Date(2026, 11, 9, 22, 0)
  it("uses calendar days, not 24-hour blocks", () => {
    expect(dueLabel(new Date(2026, 11, 9, 22, 10), evening)).toBe("due today")
    expect(dueLabel(new Date(2026, 11, 9, 8, 0), evening)).toBe("due today")
    expect(dueLabel(new Date(2026, 11, 10, 1, 0), evening)).toBe("due tomorrow")
    expect(dueLabel(new Date(2026, 11, 14, 9, 0), evening)).toBe("due in 5d")
    expect(dueLabel(new Date(2026, 11, 8, 23, 0), evening)).toBe("overdue")
  })
  it("never reports a review in the future as negative days ago", () => {
    expect(daysSince(new Date(2026, 11, 9, 22, 5), evening)).toBe(0)
    expect(daysSince(new Date(2026, 11, 7, 23, 0), evening)).toBe(2)
  })
})

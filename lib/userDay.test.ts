import { describe, it, expect } from "vitest"
import { dayKeyIn, isTimeZone, shiftDay, startOfDayIn, userDay } from "./userDay"

const HOUR = 60 * 60 * 1000

describe("userDay", () => {
  it("rolls over at midnight in India, not at 5:30 am", () => {
    const day = userDay(new Date("2026-12-23T19:00:00Z"), "Asia/Kolkata") // 00:30 on the 24th
    expect(day.key).toBe("2026-12-24")
    expect(day.start.toISOString()).toBe("2026-12-23T18:30:00.000Z")
    expect(day.end.toISOString()).toBe("2026-12-24T18:30:00.000Z")
  })
  it("works west of UTC", () => {
    const day = userDay(new Date("2026-12-24T03:00:00Z"), "America/Los_Angeles") // 7 pm on the 23rd
    expect(day.key).toBe("2026-12-23")
    expect(day.end.toISOString()).toBe("2026-12-24T08:00:00.000Z")
  })
  it("handles 23 and 25 hour days", () => {
    const length = (at: string) => { const d = userDay(new Date(at), "America/Los_Angeles"); return (+d.end - +d.start) / HOUR }
    expect(length("2026-03-08T20:00:00Z")).toBe(23)
    expect(length("2026-11-01T20:00:00Z")).toBe(25)
  })
  it("starts at 1 am where clocks jump forward at midnight", () => {
    const start = startOfDayIn("2026-09-06", "America/Santiago")
    expect(start.toISOString()).toBe("2026-09-06T04:00:00.000Z")
    expect(dayKeyIn("America/Santiago")(start)).toBe("2026-09-06")
  })
  it("leaves no gap between days, all year, in awkward timezones", () => {
    for (const zone of ["Asia/Kolkata", "America/Santiago", "Africa/Cairo", "Pacific/Apia", "Australia/Lord_Howe", "America/New_York"]) {
      const keyAt = dayKeyIn(zone)
      for (let key = "2026-01-01"; key < "2027-01-01"; key = shiftDay(key, 1)) {
        const start = startOfDayIn(key, zone)
        expect(keyAt(start)).toBe(key)
        expect(keyAt(+start - 1)).toBe(shiftDay(key, -1))
      }
    }
  })
  it("falls back to UTC when the timezone is missing or wrong", () => {
    const now = new Date("2026-12-23T19:00:00Z")
    for (const zone of [null, undefined, "", "Mars/Base"]) expect(userDay(now, zone).start.toISOString()).toBe("2026-12-23T00:00:00.000Z")
    expect(isTimeZone("Asia/Kolkata")).toBe(true)
    expect(isTimeZone("Mars/Base")).toBe(false)
    expect(isTimeZone(5)).toBe(false)
  })
})

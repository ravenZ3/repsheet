/**
 * The user's own calendar day. The server runs in UTC, so "today" has to be
 * worked out from the timezone the browser reported (User.timezone).
 */

const formats = new Map<string, Intl.DateTimeFormat>()

function formatFor(timeZone: string): Intl.DateTimeFormat {
  let f = formats.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    })
    formats.set(timeZone, f)
  }
  return f
}

export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return false
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value })
    return true
  } catch {
    return false
  }
}

const zoneOrUtc = (timeZone: string | null | undefined) => (isTimeZone(timeZone) ? timeZone : "UTC")

/** The wall clock in a timezone, as if it were UTC, in ms. */
function wallClock(at: number, timeZone: string): number {
  const p: Record<string, number> = {}
  for (const { type, value } of formatFor(timeZone).formatToParts(at)) p[type] = Number(value)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
}

const keyOf = (utcMs: number) => new Date(utcMs).toISOString().slice(0, 10)

/** Moves a "yyyy-MM-dd" key by whole days. */
export function shiftDay(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return keyOf(d.getTime())
}

/** "yyyy-MM-dd" for each date, in one timezone. */
export function dayKeyIn(timeZone: string | null | undefined): (at: Date | number) => string {
  const zone = zoneOrUtc(timeZone)
  return (at) => keyOf(wallClock(Number(at), zone))
}

/** First moment of a calendar day in a timezone. */
export function startOfDayIn(key: string, timeZone: string | null | undefined): Date {
  const zone = zoneOrUtc(timeZone)
  const midnight = Date.parse(`${key}T00:00:00Z`)
  const offset = (at: number) => wallClock(at, zone) - at
  // The offset can change during the day (daylight saving), so try the one in
  // force on either side and keep the earliest moment that is on this day.
  const hour = 60 * 60 * 1000
  const tries = [midnight - offset(midnight - 26 * hour), midnight - offset(midnight + 26 * hour)]
  const onDay = tries.filter((t) => keyOf(wallClock(t, zone)) === key)
  return new Date(Math.min(...(onDay.length > 0 ? onDay : tries)))
}

export interface UserDay {
  /** "yyyy-MM-dd" */
  key: string
  start: Date
  /** Start of tomorrow. */
  end: Date
  /** Last moment of today: anything scheduled up to here is due today. */
  dueBy: Date
}

export function userDay(now: Date, timeZone: string | null | undefined): UserDay {
  const key = dayKeyIn(timeZone)(now)
  const end = startOfDayIn(shiftDay(key, 1), timeZone)
  return { key, start: startOfDayIn(key, timeZone), end, dueBy: new Date(end.getTime() - 1) }
}

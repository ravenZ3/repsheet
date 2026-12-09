const DAY = 24 * 60 * 60 * 1000

/** "Next review tomorrow", "in 3 days", "in 2 months": shown right after rating. */
export function describeNextReview(next: Date | string | null | undefined, now: Date = new Date()): string | null {
  if (!next) return null
  const at = new Date(next)
  if (isNaN(at.getTime())) return null
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOf(at) - startOf(now)) / DAY)
  if (days <= 0) {
    // FSRS learning steps bring a new or forgotten card back within the day.
    const minutes = Math.max(1, Math.round((at.getTime() - now.getTime()) / 60000))
    if (minutes < 60) return `Back in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`
    const hours = Math.round(minutes / 60)
    return `Back in ${hours} ${hours === 1 ? "hour" : "hours"}`
  }
  if (days === 1) return "Next review tomorrow"
  if (days < 30) return `Next review in ${days} days`
  const months = Math.round(days / 30)
  if (months < 12) return `Next review in ${months} ${months === 1 ? "month" : "months"}`
  const years = Math.round(days / 365)
  return `Next review in ${years} ${years === 1 ? "year" : "years"}`
}

/** Whole calendar days from `now` to `date` (negative in the past), by local date. */
export function calendarDaysFrom(date: Date | string | number, now: Date | number): number {
  const a = new Date(date)
  const b = new Date(now)
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  return Math.round((start(a) - start(b)) / DAY)
}

/** List label: "overdue", "due today", "due tomorrow", "due in 5d". */
export function dueLabel(next: Date | string, now: Date | number): string {
  const days = calendarDaysFrom(next, now)
  if (days < 0) return "overdue"
  if (days === 0) return "due today"
  if (days === 1) return "due tomorrow"
  return `due in ${days}d`
}

/** Days since a review, never negative: 0 means today. */
export function daysSince(date: Date | string, now: Date | number): number {
  return Math.max(0, -calendarDaysFrom(date, now))
}

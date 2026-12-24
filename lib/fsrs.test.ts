import { describe, it, expect } from "vitest";
import { scheduleReview, isValidRating, computeRecall, isReviewDue } from "./fsrs";
import { userDay } from "./userDay";

describe("isValidRating", () => {
  it("accepts 1..4", () => {
    expect(isValidRating(1)).toBe(true);
    expect(isValidRating(4)).toBe(true);
  });
  it("rejects out-of-range and non-numbers", () => {
    expect(isValidRating(0)).toBe(false);
    expect(isValidRating(5)).toBe(false);
    expect(isValidRating("3")).toBe(false);
    expect(isValidRating(undefined)).toBe(false);
  });
});

describe("computeRecall", () => {
  const now = new Date("2026-06-29T00:00:00Z");
  const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

  it("is 1 for a card never reviewed or missing stability", () => {
    expect(computeRecall({ stability: 10, lastReview: null }, now)).toBe(1);
    expect(computeRecall({ stability: null, lastReview: daysAgo(5) }, now)).toBe(1);
    expect(computeRecall({ stability: 0, lastReview: daysAgo(5) }, now)).toBe(1);
  });

  it("is 1 just after review and decays as time passes", () => {
    expect(computeRecall({ stability: 10, lastReview: now }, now)).toBe(1);
    const fresh = computeRecall({ stability: 10, lastReview: daysAgo(1) }, now);
    const stale = computeRecall({ stability: 10, lastReview: daysAgo(30) }, now);
    expect(fresh).toBeLessThan(1);
    expect(stale).toBeLessThan(fresh);
  });

  it("hits ~0.9 when elapsed days equal one FSRS half-step (S days)", () => {
    // R = (1 + t/(9S))^-1; at t = S, R = 9/10 = 0.9.
    expect(computeRecall({ stability: 10, lastReview: daysAgo(10) }, now)).toBeCloseTo(0.9, 5);
  });
});

describe("isReviewDue", () => {
  const now = new Date("2026-06-30T12:00:00Z");
  const reviewed = new Date("2026-06-29T12:00:00Z");
  const hoursAway = (n: number) => new Date(now.getTime() + n * 60 * 60 * 1000);

  it("is due when a reviewed card has no next date scheduled", () => {
    expect(isReviewDue({ nextReviewDate: null, lastReview: reviewed }, now)).toBe(true);
  });

  it("is due when nextReviewDate has arrived or passed", () => {
    expect(isReviewDue({ nextReviewDate: now, lastReview: reviewed }, now)).toBe(true);
    expect(isReviewDue({ nextReviewDate: hoursAway(-1), lastReview: reviewed }, now)).toBe(true);
  });

  it("is NOT due when a reviewed card's nextReviewDate is still in the future", () => {
    // e.g. a problem just rated today, now scheduled for tomorrow, but still
    // surfaced by focused practice mode — re-rating it must be a no-op.
    expect(isReviewDue({ nextReviewDate: hoursAway(1), lastReview: reviewed }, now)).toBe(false);
    expect(isReviewDue({ nextReviewDate: hoursAway(24), lastReview: reviewed }, now)).toBe(false);
  });

  it("is ALWAYS due when never reviewed, even with a future nextReviewDate", () => {
    // A just-synced solve: nextReviewDate ≈ solve time and lastReview is null.
    // The very first rating must always be accepted, whatever the date says.
    expect(isReviewDue({ nextReviewDate: hoursAway(1), lastReview: null }, now)).toBe(true);
    expect(isReviewDue({ nextReviewDate: hoursAway(24), lastReview: null }, now)).toBe(true);
    expect(isReviewDue({}, now)).toBe(true);
  });
});

describe("scheduleReview", () => {
  const now = new Date("2026-06-29T00:00:00Z");

  it("returns the fields needed to persist a review", () => {
    const update = scheduleReview({}, 3, 0.9, now);
    expect(update.lastRating).toBe(3);
    expect(update.lastReview).toEqual(now);
    expect(update.nextReviewDate.getTime()).toBeGreaterThan(now.getTime());
    expect(typeof update.stability).toBe("number");
    expect(typeof update.fsrsDifficulty).toBe("number");
    expect(typeof update.fsrsState).toBe("number");
  });

  it("schedules 'Again' sooner than 'Easy' for a fresh card", () => {
    const again = scheduleReview({}, 1, 0.9, now);
    const easy = scheduleReview({}, 4, 0.9, now);
    expect(again.nextReviewDate.getTime()).toBeLessThan(easy.nextReviewDate.getTime());
  });

  it("uses provided card state as the starting point", () => {
    const update = scheduleReview(
      { stability: 50, fsrsDifficulty: 5, fsrsState: 2, lastReview: now, nextReviewDate: now },
      3,
      0.9,
      now
    );
    expect(update.nextReviewDate.getTime()).toBeGreaterThan(now.getTime());
  });
});

describe("scheduleReview intervals", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const now = new Date("2026-06-29T08:00:00Z");
  const days = (d: Date, from = now) => (d.getTime() - from.getTime()) / DAY;

  it("spaces the first review by FSRS, not by minutes", () => {
    expect([1, 2, 3, 4].map((r) => days(scheduleReview({}, r, 0.9, now).nextReviewDate))).toEqual([1, 1, 2, 6]);
  });

  it("follows the target retention from the very first review", () => {
    const relaxed = scheduleReview({}, 3, 0.8, now).nextReviewDate;
    const strict = scheduleReview({}, 3, 0.95, now).nextReviewDate;
    expect(days(relaxed)).toBeGreaterThan(days(strict));
  });

  it("brings a forgotten problem back in days, set by its new stability", () => {
    const card = { stability: 30, fsrsDifficulty: 5, fsrsState: 2, lastReview: new Date(now.getTime() - 30 * DAY), nextReviewDate: now };
    const again = scheduleReview(card, 1, 0.9, now);
    expect(days(again.nextReviewDate)).toBe(Math.max(1, Math.round(again.stability)));
    expect(again.stability).toBeLessThan(card.stability);
    expect(again.fsrsState).toBe(3); // still listed under "relearning"
  });

  it("learns from the review after a forgotten or first one", () => {
    const first = scheduleReview({}, 1, 0.9, now);
    const later = new Date(now.getTime() + 20 * DAY);
    const second = scheduleReview(first, 3, 0.9, later);
    expect(second.stability).toBeGreaterThan(first.stability);
    expect(days(second.nextReviewDate, later)).toBeGreaterThan(1);
  });

  it("never lands before the user's tomorrow, even on a 25 hour day", () => {
    const at = new Date("2026-11-01T07:10:00Z"); // 00:10 in Los Angeles, clocks go back
    const day = userDay(at, "America/Los_Angeles");
    const next = scheduleReview({}, 1, 0.9, at, day.end).nextReviewDate;
    expect(next).toEqual(day.end);
    expect(isReviewDue({ nextReviewDate: next, lastReview: at }, day.dueBy)).toBe(false);
  });

  it("accepts a rating any time on the due date, and only once", () => {
    const day = userDay(now, "Asia/Kolkata");
    const card = { stability: 5, fsrsDifficulty: 5, fsrsState: 2, lastReview: new Date(now.getTime() - 5 * DAY), nextReviewDate: new Date(now.getTime() + 60 * 60 * 1000) };
    expect(isReviewDue(card, day.dueBy)).toBe(true);
    for (const r of [1, 2, 3, 4]) expect(isReviewDue(scheduleReview(card, r, 0.9, now, day.end), day.dueBy)).toBe(false);
  });
});

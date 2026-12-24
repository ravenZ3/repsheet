import { FSRS, Card, Rating, State } from "fsrs.js";

const DAY = 24 * 60 * 60 * 1000;

export const MAX_INTERVAL = 365;
export const DEFAULT_RETENTION = 0.9;
export const DEFAULT_STABILITY = 2.5;
export const DEFAULT_DIFFICULTY = 3.5;

/** The FSRS-relevant state of a problem. */
export interface FsrsCardState {
  stability?: number | null;
  fsrsDifficulty?: number | null;
  fsrsState?: number | null;
  nextReviewDate?: Date | null;
  lastReview?: Date | null;
}

/** The fields to persist back onto a Problem after a review. */
export interface FsrsUpdate {
  stability: number;
  fsrsDifficulty: number;
  fsrsState: number;
  lastRating: number;
  lastReview: Date;
  nextReviewDate: Date;
}

/**
 * Runs the FSRS scheduler for a single review and returns the fields to persist.
 * Shared by the web review flow (`app/review/mark`) and the extension capture
 * endpoint so scheduling logic lives in exactly one place.
 *
 * fsrs.js has flashcard-style short steps: a new card comes back in 1 to 10
 * minutes, a forgotten one in 5, and the review after such a step does not
 * update stability at all. Nobody re-solves a problem minutes later, so there
 * are no short steps here: every interval comes from FSRS's own stability, and
 * every review after the first updates it.
 *
 * `earliest` is the start of the user's tomorrow. A one-day interval can still
 * land on the same date when the clocks go back.
 */
export function scheduleReview(
  problem: FsrsCardState,
  rating: number,
  retention: number = DEFAULT_RETENTION,
  now: Date = new Date(),
  earliest: Date = now
): FsrsUpdate {
  const fsrs = new FSRS();
  fsrs.p.maximum_interval = MAX_INTERVAL;
  fsrs.p.request_retention = retention ?? DEFAULT_RETENTION;

  const card = new Card();
  card.state = problem.fsrsState ? State.Review : State.New;
  card.due = problem.nextReviewDate ?? now;
  card.last_review = problem.lastReview ?? now;
  card.stability = problem.stability ?? DEFAULT_STABILITY;
  card.difficulty = problem.fsrsDifficulty ?? DEFAULT_DIFFICULTY;

  const schedule = fsrs.repeat(card, now);
  const outcome = schedule[rating as Rating];
  const shortStep = card.state === State.New || rating === Rating.Again;
  const due = shortStep
    ? now.getTime() + fsrs.next_interval(outcome.card.stability) * DAY
    : outcome.card.due.getTime();

  return {
    stability: outcome.card.stability,
    fsrsDifficulty: outcome.card.difficulty,
    fsrsState: outcome.card.state,
    lastRating: rating,
    lastReview: now,
    nextReviewDate: new Date(Math.max(due, earliest.getTime())),
  };
}

/**
 * Current recall probability (FSRS retrievability) for a card, derived from its
 * stored stability and time since last review. Matches fsrs.js's own forgetting
 * curve: R = (1 + t/(9S))^-1, with t in days. A card that has never been
 * reviewed (or has no stability) is treated as fully fresh (1).
 */
export function computeRecall(
  problem: Pick<FsrsCardState, "stability" | "lastReview">,
  now: Date = new Date()
): number {
  if (!problem.lastReview || !problem.stability || problem.stability <= 0) return 1;
  const elapsedDays = (now.getTime() - problem.lastReview.getTime()) / (24 * 60 * 60 * 1000);
  if (elapsedDays <= 0) return 1;
  return Math.pow(1 + elapsedDays / (9 * problem.stability), -1);
}

/**
 * Whether a review should advance the FSRS schedule. Pass the end of the user's
 * day (`userDay().dueBy`), the same moment the queue uses: if the two differ,
 * the queue shows problems whose ratings are then ignored. The very
 * first review of a card (never reviewed → `lastReview` is null) is always
 * accepted, whatever its nextReviewDate says — a just-imported solve carries a
 * nextReviewDate equal to its solve time, which can sit a hair in the future, and
 * dropping that first rating would leave the card stuck due-now and unrateable.
 * Once reviewed, a review counts only when the card has no next date or its
 * nextReviewDate has arrived; re-rating a card still scheduled in the future — a
 * not-due problem surfaced by focused practice mode, a double-click, or a
 * duplicate request — must be an idempotent no-op so it can't inflate
 * stability/reviewCount. Mirrors the extension capture endpoint's dedupe gate.
 */
export function isReviewDue(
  problem: Pick<FsrsCardState, "nextReviewDate" | "lastReview">,
  dueBy: Date = new Date()
): boolean {
  if (!problem.lastReview) return true;
  return !problem.nextReviewDate || problem.nextReviewDate <= dueBy;
}

/** Valid FSRS ratings: 1=Again, 2=Hard, 3=Good, 4=Easy. Must be an integer —
 * `fsrs.repeat()[rating]` on a fractional rating indexes undefined and crashes. */
export function isValidRating(rating: unknown): rating is number {
  return typeof rating === "number" && Number.isInteger(rating) && rating >= 1 && rating <= 4;
}

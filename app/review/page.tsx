import prisma from '@/lib/prisma';
import { Problem } from '@prisma/client';
import ReviewPageContent, { type PracticeSuggestion, type QueueMeta } from '@/components/ReviewPageContent';
import FocusChips from '@/components/FocusChips';
import ActiveFocusSync from '@/components/ActiveFocusSync';
import TimezoneSync from '@/components/TimezoneSync';
// Import authentication tools
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/authOptions';
import { redirect } from 'next/navigation';
import { getCatalog } from '@/lib/patterns';
import { buildPatternView, splitPatternProblems, type MatchableProblem } from '@/lib/patterns/match';
import { resolveFocusChips, type FocusChip } from '@/lib/focusChips';
import { reportError } from "@/lib/apiError";
import { buildGlobalQueue } from '@/lib/reviewQueue';
import { countReviewedToday } from '@/lib/reviewedToday';
import { userDay } from '@/lib/userDay';

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ topic?: string, state?: string, pattern?: string }> }) {
  const resolvedParams = await searchParams;
  const topicFilter = resolvedParams.topic;
  const stateFilter = resolvedParams.state;
  const patternFilter = resolvedParams.pattern;

  // --- STEP 2: Get the user's session securely ---
  const session = await getServerSession(authOptions);

  // --- STEP 3: Protect the page ---
  if (!session || !session.user?.id) {
    redirect('/login');
  }

  let problems: Problem[] = [];
  let reviewedToday = 0;
  let totalDue = 0;
  let limit = 20;
  let timezone: string | null = null;
  let error: string | null = null;
  let focusTitle: string | undefined;
  let suggestions: PracticeSuggestion[] = [];
  let focusChips: FocusChip[] = [];
  const queueMeta: Record<string, QueueMeta> = {};

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { dailyReviewLimit: true, focusTags: true, timezone: true },
    });
    limit = user?.dailyReviewLimit || 20;
    timezone = user?.timezone ?? null;
    const { start, end, dueBy } = userDay(new Date(), timezone);
    focusChips = resolveFocusChips(user?.focusTags ?? []);

    reviewedToday = await countReviewedToday(session.user.id, start, end);

    if (patternFilter) {
      // --- Pattern focused practice ---
      // Match the user's problems against the catalog pattern, then split into
      // due / in-progress (both rateable) and not-yet-solved (suggestions).
      const all = await prisma.problem.findMany({ where: { userId: session.user.id } });
      const progress = await prisma.patternProgress.findMany({ where: { userId: session.user.id } });
      const progressMap = new Map(progress.map((p) => [p.patternId, { nextReviewDate: p.nextReviewDate, lastRating: p.lastRating }]));
      const matchable: MatchableProblem[] = all.map((p) => ({
        id: p.id,
        name: p.name,
        link: p.link,
        platform: p.platform,
        nextReviewDate: p.nextReviewDate,
        lastRating: p.lastRating,
        isStarred: p.isStarred,
      }));
      const view = buildPatternView(getCatalog(), matchable, progressMap, dueBy).find((v) => v.id === patternFilter);
      if (view) {
        focusTitle = view.name;
        // Agenda is due-only: a problem rated today is scheduled into the future
        // (moves to the inProgress bucket) and must leave the queue, not linger
        // and get re-shown on reload. Not-yet-solved stays as suggestions below.
        const { due, notSolved } = splitPatternProblems(view);
        const byId = new Map(all.map((p) => [p.id, p]));
        problems = due
          .map((cv) => (cv.problemId ? byId.get(cv.problemId) : null))
          .filter((p): p is Problem => Boolean(p));
        suggestions = notSolved.map((n) => ({ name: n.name, url: n.url, difficulty: n.difficulty }));
        totalDue = due.length;
      } else {
        error = 'Unknown pattern';
      }
    } else if (topicFilter || stateFilter === 'relearning') {
      // --- Skill/relearning focus: still Problem-level (category tags and
      // struggling state are orthogonal to pattern-level FSRS) ---
      totalDue = await prisma.problem.count({
        where: {
          userId: session.user.id,
          ...(stateFilter === 'relearning' ? { fsrsState: 3 } : { category: { has: topicFilter }, nextReviewDate: { lte: dueBy } }),
        },
      });

      problems = await prisma.problem.findMany({
        where: {
          userId: session.user.id,
          ...(stateFilter === 'relearning' ? { fsrsState: 3 } : { category: { has: topicFilter }, nextReviewDate: { lte: dueBy } }),
        },
        orderBy: { lastReview: 'asc' },
        take: 50, // Pull up to 50 items for focused practice mode
      });
    } else {
      // --- Global queue (see lib/reviewQueue.ts): due patterns, starred
      // problems, then problems outside the pattern catalog. ---
      const remainingQuota = Math.max(0, limit - reviewedToday);

      const [progressRows, allProblems] = await Promise.all([
        prisma.patternProgress.findMany({
          where: { userId: session.user.id },
          select: { patternId: true, nextReviewDate: true, lastRating: true },
        }),
        prisma.problem.findMany({ where: { userId: session.user.id } }),
      ]);

      const queue = buildGlobalQueue(getCatalog(), allProblems, progressRows, dueBy);
      totalDue = queue.entries.length;
      suggestions = queue.suggestions;

      const byId = new Map(allProblems.map((p) => [p.id, p]));
      const shown = queue.entries.slice(0, remainingQuota);
      problems = shown.map((e) => byId.get(e.problemId)).filter((p): p is Problem => Boolean(p));
      for (const e of shown) {
        if (e.kind === 'pattern') queueMeta[e.problemId] = { kind: 'pattern', patternName: e.patternName };
        else if (e.kind === 'starred') queueMeta[e.problemId] = { kind: 'starred' };
      }
    }
  } catch (err) {
    const { ref } = reportError('review/page', err);
    error = `Failed to load your reviews (ref ${ref})`;
  }

  // Whatever is due but not on the page, so the two numbers always add up.
  const backlog = Math.max(0, totalDue - problems.length);

  const showChips = !topicFilter && !patternFilter && stateFilter !== 'relearning' && focusChips.length > 0;

  // Mirrored to the extension via a client-side POST (see ActiveFocusSync).
  // Pattern/skill focus sets it; global/relearning clears it.
  const activeFocus = patternFilter
    ? `pattern:${patternFilter}`
    : topicFilter
    ? `skill:${topicFilter}`
    : null;

  // Remount ReviewPageContent when the focus changes so its useState-derived
  // queue resets instead of showing the previous focus's stale problems.
  const focusKey = patternFilter
    ? `pattern:${patternFilter}`
    : topicFilter
    ? `topic:${topicFilter}`
    : stateFilter
    ? `state:${stateFilter}`
    : 'global';

  return (
    <>
      <ActiveFocusSync activeFocus={activeFocus} />
      {!error && <TimezoneSync saved={timezone} />}
      {showChips && (
        <div className="container mx-auto px-4 md:px-6 max-w-6xl pt-4">
          <FocusChips chips={focusChips} />
        </div>
      )}
      <ReviewPageContent
        key={focusKey}
        problems={problems}
        reviewedToday={reviewedToday}
        backlog={backlog}
        error={error}
        topicFocus={topicFilter}
        focusTitle={focusTitle}
        suggestions={suggestions}
        queueMeta={queueMeta}
      />
    </>
  );
}

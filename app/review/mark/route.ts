import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { scheduleReview, isReviewDue, isValidRating, type FsrsCardState } from '@/lib/fsrs';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/authOptions';
import { getCatalog } from '@/lib/patterns';
import { findPatternsForProblem } from '@/lib/patterns/match';
import { errorResponse } from "@/lib/apiError";
import { userDay } from "@/lib/userDay";

const EMPTY_CARD: FsrsCardState = { stability: null, fsrsDifficulty: null, fsrsState: 0, nextReviewDate: null, lastReview: null };

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !session.user?.id) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  try {
    const { id, rating } = await req.json();

    if (typeof id !== 'string' || id.length === 0 || !isValidRating(rating)) {
      return NextResponse.json({ error: 'Invalid problem ID or rating' }, { status: 400 });
    }

    // Fetch the problem (only if it belongs to the logged-in user) and the
    // user's FSRS settings in parallel — independent reads.
    const [problem, userSettings] = await Promise.all([
      prisma.problem.findFirst({
        where: {
          id,
          userId: session.user.id, // <-- SECURITY CHECK
        },
        select: {
          stability: true,
          fsrsDifficulty: true,
          fsrsState: true,
          reviewCount: true,
          nextReviewDate: true,
          lastRating: true,
          lastReview: true,
          isStarred: true,
          link: true,
          name: true,
          platform: true,
        },
      }),
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: { fsrsTargetRetention: true, timezone: true },
      }),
    ]);

    if (!problem) {
      return NextResponse.json({ error: 'Problem not found or you do not have permission' }, { status: 404 });
    }

    // --- Shared FSRS scheduling (see lib/fsrs.ts) ---
    const now = new Date();
    const today = userDay(now, userSettings?.timezone);
    const retention = userSettings?.fsrsTargetRetention ?? undefined;

    // Starred problems keep individual FSRS tracking (the explicit "drill this
    // exact problem" escape hatch); anything outside the pattern catalog has no
    // aggregation target and falls back to the same per-Problem path. Everything
    // else schedules the matched pattern(s) instead of the problem itself — the
    // backlog that used to pile up per-problem now accrues per pattern.
    const matchedPatternIds = problem.isStarred ? [] : findPatternsForProblem(getCatalog(), problem);

    if (problem.isStarred || matchedPatternIds.length === 0) {
      // Idempotency guard. Focused practice mode (skill/pattern) surfaces solved
      // problems regardless of their nextReviewDate, so a problem just rated today
      // stays on the card and could be re-rated — each re-rate would re-run FSRS
      // and append a Review, inflating stability/reviewCount. Only advance the
      // schedule for a genuinely-due (or never-scheduled) review; anything else is
      // a no-op. Done in a transaction with an optimistic guard on reviewCount so
      // two concurrent clicks can't both schedule. Mirrors the capture endpoint.
      if (!isReviewDue(problem, today.dueBy)) {
        return NextResponse.json(
          { success: true, deduped: true, target: 'problem', nextReviewDate: problem.nextReviewDate },
          { status: 200 }
        );
      }

      const fsrsUpdate = scheduleReview(problem, rating, retention, now, today.end);

      const deduped = await prisma.$transaction(async (tx) => {
        // Optimistic guard: only the writer that still sees the reviewCount we read
        // wins; a racing duplicate updates 0 rows and becomes a no-op. We lock on
        // reviewCount (a non-null Int that changes every review), NOT lastReview —
        // Prisma+Mongo's `lastReview: null` filter matches no rows, so a
        // never-reviewed problem would always guard 0 and drop its first rating.
        const guard = await tx.problem.updateMany({
          where: {
            id,
            userId: session.user.id, // <-- SECURITY CHECK
            reviewCount: problem.reviewCount,
          },
          data: {
            ...fsrsUpdate,
            reviewCount: { increment: 1 },
          },
        });
        if (guard.count === 0) return true;

        await tx.review.create({
          data: {
            userId: session.user.id,
            problemId: id,
            date: now,
            rating,
          },
        });
        return false;
      });

      return NextResponse.json(
        { success: true, deduped, target: 'problem', nextReviewDate: fsrsUpdate.nextReviewDate },
        { status: 200 }
      );
    }

    // --- Pattern-level scheduling ---
    // One rated problem can match several catalog patterns; schedule every
    // pattern it's genuine recall evidence for, and only create one Review row
    // (tied to the problem actually shown) if at least one pattern advanced.
    const scheduled: { patternId: string; nextReviewDate: Date }[] = [];

    await prisma.$transaction(async (tx) => {
      for (const patternId of matchedPatternIds) {
        const existing = await tx.patternProgress.findFirst({
          where: { userId: session.user.id, patternId },
          select: { stability: true, fsrsDifficulty: true, fsrsState: true, reviewCount: true, nextReviewDate: true, lastRating: true, lastReview: true },
        });
        const cardState: FsrsCardState = existing ?? EMPTY_CARD;
        if (!isReviewDue(cardState, today.dueBy)) continue;

        const fsrsUpdate = scheduleReview(cardState, rating, retention, now, today.end);

        if (!existing) {
          try {
            await tx.patternProgress.create({
              data: { userId: session.user.id, patternId, ...fsrsUpdate, reviewCount: 1 },
            });
            scheduled.push({ patternId, nextReviewDate: fsrsUpdate.nextReviewDate });
          } catch (e) {
            // Lost a create race to a concurrent request for the same pattern —
            // treat it like any other dedupe, not an error.
            if (!(e instanceof Prisma.PrismaClientKnownRequestError) || e.code !== 'P2002') throw e;
          }
        } else {
          const guard = await tx.patternProgress.updateMany({
            where: { userId: session.user.id, patternId, reviewCount: existing.reviewCount },
            data: { ...fsrsUpdate, reviewCount: { increment: 1 } },
          });
          if (guard.count > 0) scheduled.push({ patternId, nextReviewDate: fsrsUpdate.nextReviewDate });
        }
      }

      if (scheduled.length > 0) {
        await tx.review.create({
          data: { userId: session.user.id, problemId: id, date: now, rating },
        });
      }
    });

    const nextReviewDate = scheduled.length > 0
      ? scheduled.reduce((min, s) => (s.nextReviewDate < min ? s.nextReviewDate : min), scheduled[0].nextReviewDate)
      : null;

    return NextResponse.json(
      { success: true, deduped: scheduled.length === 0, target: 'pattern', scheduled, nextReviewDate },
      { status: 200 }
    );
  } catch (err) {
    const { status, message } = errorResponse('review/mark', err, 'Failed to mark review');
    return NextResponse.json({ error: message }, { status });
  }
}
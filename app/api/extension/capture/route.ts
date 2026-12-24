import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { getUserIdFromRequest } from "@/lib/extensionAuth";
import { corsJson, preflight } from "@/lib/extensionCors";
import { scheduleReview, isValidRating, isReviewDue } from "@/lib/fsrs";
import { normalizeDifficulty } from "@/lib/difficulty";
import { getCatalog } from "@/lib/patterns";
import { findPatternsForProblem } from "@/lib/patterns/match";
import { errorResponse } from "@/lib/apiError";
import { topicTags } from "@/lib/tags";
import { userDay } from "@/lib/userDay";

export async function OPTIONS(req: NextRequest) {
  return preflight(req);
}

const captureSchema = z.object({
  name: z.string().min(1),
  platform: z.string().min(1),
  link: z.string().url(),
  difficulty: z.string().optional(),
  tags: z.array(z.string()).optional().default([]),
  rating: z.number().int().min(1).max(4),
  platformRating: z.number().int().optional(),
});

/**
 * Full capture from the browser extension: create-or-find the problem by URL
 * (matching the sync's dedupe key), apply the FSRS rating, and record a Review —
 * all in one call so there's no race with the periodic sync.
 */
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) {
    return corsJson(req, { success: false, message: "Unauthorized" }, 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return corsJson(req, { success: false, message: "Invalid JSON" }, 400);
  }

  const parsed = captureSchema.safeParse(body);
  if (!parsed.success) {
    return corsJson(req, { success: false, message: parsed.error.issues[0].message }, 400);
  }
  const data = parsed.data;

  if (!isValidRating(data.rating)) {
    return corsJson(req, { success: false, message: "Invalid rating" }, 400);
  }

  try {
    const now = new Date();

    // Idempotent capture. A duplicate of the same solve (repeated overlay fires,
    // double-clicks, multi-device, a retried request) always arrives after the
    // first one has already pushed nextReviewDate into the future. So we only
    // advance FSRS for a genuinely due — or brand-new — review; anything else is
    // a no-op. Done inside a transaction with an optimistic guard on lastReview
    // so two concurrent clicks can't both schedule. This is what protects FSRS
    // from duplicate captures; the client-side cooldown is only a fast-path.
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { fsrsTargetRetention: true, timezone: true },
      });
      const today = userDay(now, user?.timezone);

      // Dedupe the problem by URL scoped to the user — same key the sync uses.
      let problem = await tx.problem.findFirst({
        where: { userId, link: data.link },
      });
      const isNew = !problem;

      if (!problem) {
        problem = await tx.problem.create({
          data: {
            userId,
            name: data.name,
            platform: data.platform,
            link: data.link,
            difficulty: normalizeDifficulty(data.difficulty),
            category: topicTags(data.tags),
            platformRating: data.platformRating ?? null,
            dateSolved: now,
            nextReviewDate: now,
            reviewCount: 0,
          },
        });
      }

      // A captured "I solved this" is a bulk-sync signal, not an explicit recall
      // rating — pattern FSRS state should only move from an actual rated review
      // on /review (or a starred problem's own drill). So skip FSRS entirely for
      // anything that matches a catalog pattern and isn't starred; otherwise this
      // would just relocate the old per-problem backlog-inflation bug onto patterns.
      const matchedPatternIds = problem.isStarred ? [] : findPatternsForProblem(getCatalog(), problem);
      if (!problem.isStarred && matchedPatternIds.length > 0) {
        return { deduped: false, problemId: problem.id, nextReviewDate: null };
      }

      const isDue = isNew || isReviewDue(problem, today.dueBy);
      if (!isDue) {
        return { deduped: true, problemId: problem.id, nextReviewDate: problem.nextReviewDate };
      }

      const fsrsUpdate = scheduleReview(
        problem,
        data.rating,
        user?.fsrsTargetRetention ?? undefined,
        now,
        today.end
      );

      // Optimistic guard: only the writer that still sees the reviewCount we
      // read wins; a racing duplicate updates 0 rows and falls through to a
      // no-op. Locked on reviewCount (non-null Int), NOT lastReview — Prisma+Mongo
      // matches no rows for `lastReview: null`, so a never-reviewed problem would
      // always guard 0 and silently drop its first rating.
      const guard = await tx.problem.updateMany({
        where: { id: problem.id, reviewCount: problem.reviewCount },
        data: { ...fsrsUpdate, reviewCount: { increment: 1 } },
      });
      if (guard.count === 0) {
        return { deduped: true, problemId: problem.id, nextReviewDate: problem.nextReviewDate };
      }

      await tx.review.create({
        data: { userId, problemId: problem.id, date: now, rating: data.rating },
      });

      return { deduped: false, problemId: problem.id, nextReviewDate: fsrsUpdate.nextReviewDate };
    });

    return corsJson(req, { success: true, ...result });
  } catch (error) {
    const { status, message } = errorResponse("extension/capture", error, "Capture failed");
    return corsJson(req, { success: false, message }, status);
  }
}

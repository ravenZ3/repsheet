import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { getUserIdFromRequest } from "@/lib/extensionAuth";
import { corsJson, preflight } from "@/lib/extensionCors";
import { parseFocusTag } from "@/lib/focusTags";
import { getCatalog } from "@/lib/patterns";
import { buildPatternView, splitPatternProblems, type MatchableProblem, type PatternProgressLike } from "@/lib/patterns/match";
import { computeRecall } from "@/lib/fsrs";
import { buildPatternFocusLists, byRecallAsc, type ProblemRow, type UnsolvedRow } from "@/lib/extensionFocus";
import { errorResponse } from "@/lib/apiError";
import { buildGlobalQueue, dueCounts } from "@/lib/reviewQueue";

interface ActiveFocusSummary {
  kind: "pattern" | "skill";
  value: string;
  label: string;
  count: number;
  problems: ProblemRow[]; // the agenda: due-only
  unsolved: UnsolvedRow[];
}

/** The one problem-set fetch this route makes; the union of the fields the
 * badge counts, skill focus, and pattern focus each need. */
interface SummaryProblem {
  id: string;
  name: string;
  link: string | null;
  platform: string | null;
  category: string[];
  nextReviewDate: Date | null;
  lastRating: number | null;
  stability: number | null;
  lastReview: Date | null;
  isStarred: boolean;
}

/** Computes the active-focus label, queue count, and problem rows for the popup.
 * Operates on the problems already fetched for the badge counts — no second
 * full findMany per poll. */
function computeActiveFocus(
  problems: SummaryProblem[],
  activeFocus: string | null | undefined,
  patternProgress: Map<string, PatternProgressLike>,
  now: Date
): ActiveFocusSummary | null {
  const tag = activeFocus ? parseFocusTag(activeFocus) : null;
  if (!tag) return null;

  if (tag.kind === "skill") {
    const agenda: ProblemRow[] = problems
      .filter((p) => p.category.includes(tag.value))
      .filter((p) => p.nextReviewDate != null && p.nextReviewDate <= now)
      .map((p) => ({ name: p.name, url: p.link, recall: computeRecall(p, now) }))
      .sort(byRecallAsc);
    return { kind: "skill", value: tag.value, label: tag.value, count: agenda.length, problems: agenda, unsolved: [] };
  }

  // pattern: match the user's problems to the catalog pattern (due + in-progress)
  const matchable: MatchableProblem[] = problems;
  const view = buildPatternView(getCatalog(), matchable, patternProgress, now).find((v) => v.id === tag.value);
  if (!view) return null;
  const buckets = splitPatternProblems(view);

  // Recall lives on the user's Problem row, keyed by the view's problemId.
  const fsrsById = new Map(problems.map((p) => [p.id, p]));
  const recallFor = (problemId: string | null) => {
    const src = problemId ? fsrsById.get(problemId) : null;
    return src ? computeRecall(src, now) : 1;
  };
  const { agenda, unsolved } = buildPatternFocusLists(buckets, recallFor);
  return { kind: "pattern", value: tag.value, label: view.name, count: agenda.length, problems: agenda, unsolved };
}

export async function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * Lightweight summary for the extension badge + popup.
 * Mirrors the dashboard's due/reviewed computation (app/dashboard/page.tsx).
 */
export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) {
    return corsJson(req, { success: false, message: "Unauthorized" }, 401);
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { dailyReviewLimit: true, activeFocus: true },
    });
    const limit = user?.dailyReviewLimit ?? 20;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

    const [problems, progress] = await Promise.all([
      prisma.problem.findMany({
        where: { userId },
        select: {
          id: true, name: true, link: true, platform: true, category: true,
          nextReviewDate: true, lastRating: true, stability: true, lastReview: true, isStarred: true,
        },
      }),
      prisma.patternProgress.findMany({ where: { userId } }),
    ]);
    const patternProgress = new Map(progress.map((p) => [p.patternId, { nextReviewDate: p.nextReviewDate, lastRating: p.lastRating }]));

    // Same queue as the website (lib/reviewQueue.ts), so the badge count
    // matches the review page instead of counting every past-due problem.
    const queue = buildGlobalQueue(getCatalog(), problems, progress, now);
    const byId = new Map(problems.map((p) => [p.id, p]));
    const totalDue = queue.entries.length;
    const dueRows: ProblemRow[] = queue.entries
      .map((e) => byId.get(e.problemId))
      .filter((p): p is (typeof problems)[number] => p != null)
      .map((p) => ({ name: p.name, url: p.link, recall: computeRecall(p, now) }))
      .sort(byRecallAsc);
    let reviewedToday = 0;
    for (const p of problems) {
      if (p.lastReview && p.lastReview >= todayStart && p.lastReview < todayEnd) reviewedToday++;
    }
    const counts = dueCounts(totalDue, reviewedToday, limit);

    const activeFocus = computeActiveFocus(problems, user?.activeFocus, patternProgress, now);

    // Pills mirror the review page: in a focus they describe the focus, not the
    // global queue (review/page.tsx scopes totalDue to the focus and forces
    // backlog to 0). Reviewed stays global, matching the website. Outside a
    // focus they fall back to the global due/backlog computation.
    const dueToday = activeFocus ? activeFocus.count : counts.dueToday;
    const backlog = activeFocus ? 0 : counts.backlog;

    return corsJson(req, {
      success: true,
      dueToday,
      reviewedToday,
      backlog,
      // Focus meta drives the footer label + badge; problems is the rendered list.
      activeFocus: activeFocus
        ? { kind: activeFocus.kind, value: activeFocus.value, label: activeFocus.label, count: activeFocus.count }
        : null,
      problems: activeFocus ? activeFocus.problems : dueRows,
      // Pick-next list: present only in focus mode (catalog-backed); empty otherwise.
      unsolved: activeFocus ? activeFocus.unsolved : [],
    });
  } catch (error) {
    const { status, message } = errorResponse("extension/summary", error, "Summary failed");
    return corsJson(req, { success: false, message }, status);
  }
}

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { errorResponse, PublicError } from "@/lib/apiError";

const LEETCODE_API_ENDPOINT = "https://leetcode.com/graphql";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { leetcodeUsername: true, leetcodeLastSyncDate: true, leetcodeSolvedCount: true }
    });

    if (!user || !user.leetcodeUsername) {
      return NextResponse.json({ error: "No LeetCode username configured. Please save your username first." }, { status: 400 });
    }

    // 1. Fetch recent AC submissions and the profile's total-solved count in
    // parallel. The public API caps recentAcSubmissionList at 20 regardless of
    // `limit`, so the total-solved delta is the only way to detect solves that
    // scrolled out of the window between syncs.
    const gql = (body: object) => fetch(LEETCODE_API_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Referer": "https://leetcode.com/" },
      body: JSON.stringify(body),
    });

    const [recentRes, statsRes] = await Promise.all([
      gql({
        operationName: "recentAcSubmissions",
        variables: { username: user.leetcodeUsername, limit: 20 },
        query: `query recentAcSubmissions($username: String!, $limit: Int!) { recentAcSubmissionList(username: $username, limit: $limit) { id title titleSlug timestamp } }`
      }),
      gql({
        operationName: "userProfile",
        variables: { username: user.leetcodeUsername },
        query: `query userProfile($username: String!) { matchedUser(username: $username) { submitStatsGlobal { acSubmissionNum { difficulty count } } } }`
      }),
    ]);

    if (!recentRes.ok) throw new PublicError("Failed to fetch recent submissions from LeetCode.", 502);
    const recentData = await recentRes.json();
    const submissions = recentData?.data?.recentAcSubmissionList;

    if (!submissions || !Array.isArray(submissions)) {
         throw new PublicError("Invalid response from LeetCode or username not found.", 502);
    }

    // Total distinct problems solved, from the profile stats ("All" bucket).
    // Best-effort: null when the stats call fails — the sync still runs.
    let totalSolved: number | null = null;
    if (statsRes.ok) {
      const statsData = await statsRes.json().catch(() => null);
      const buckets = statsData?.data?.matchedUser?.submitStatsGlobal?.acSubmissionNum;
      const all = Array.isArray(buckets) ? buckets.find((b: { difficulty: string }) => b.difficulty === "All") : null;
      if (typeof all?.count === "number") totalSolved = all.count;
    }

    // Delta Optimization via Pseudo-Cursor Timestamps
    const lastSyncTime = user.leetcodeLastSyncDate ? Math.floor(user.leetcodeLastSyncDate.getTime() / 1000) : 0;
    let newSyncTime = lastSyncTime;

    // The recent list can carry several ACs of the same problem (re-submits);
    // it's newest-first, so the first occurrence per slug wins. Dedupe here in
    // memory — the insert below is a single batched createMany.
    //
    // Boundary is INCLUSIVE (>=): a second AC in the same second as the cursor
    // used to be dropped forever by the strict compare. Replaying the boundary
    // submission each sync is harmless — the DB dedupe below no-ops it.
    const newBySlug = new Map<string, { title: string; slug: string; timestamp: number }>();
    for (const sub of submissions) {
        const subTime = Number(sub.timestamp);
        if (subTime >= lastSyncTime && sub.titleSlug) {
            newSyncTime = Math.max(newSyncTime, subTime);
            if (!newBySlug.has(sub.titleSlug)) {
                newBySlug.set(sub.titleSlug, { title: sub.title, slug: sub.titleSlug, timestamp: subTime });
            }
        }
    }

    const candidates = Array.from(newBySlug.values()).map((c) => ({
        ...c,
        link: `https://leetcode.com/problems/${c.slug}/`,
    }));

    // 2. Duplicate check in ONE query (strict no-op to protect existing Repsheet
    // metadata like notes and dates). Keyed by link — the same key the extension
    // capture and Codeforces sync use — with a name fallback so rows created by
    // the old name-keyed sync still dedupe.
    const existing = candidates.length > 0 ? await prisma.problem.findMany({
        where: {
            userId: session.user.id,
            OR: [
                { link: { in: candidates.map((c) => c.link) } },
                { name: { in: candidates.map((c) => c.title) } },
            ],
        },
        select: { link: true, name: true },
    }) : [];
    const existingLinks = new Set(existing.map((e) => e.link));
    const existingNames = new Set(existing.map((e) => e.name));

    const toCreate = candidates.filter((c) => !existingLinks.has(c.link) && !existingNames.has(c.title));
    const skipped = candidates.length - toCreate.length;

    // 3. Metadata (difficulty/tags) fetches in parallel instead of serially.
    const metadata = await Promise.all(toCreate.map(async (c) => {
        try {
            const qdRes = await fetch(LEETCODE_API_ENDPOINT, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Referer": "https://leetcode.com/" },
                body: JSON.stringify({
                    operationName: "questionData",
                    variables: { titleSlug: c.slug },
                    query: `query questionData($titleSlug: String!) { question(titleSlug: $titleSlug) { difficulty topicTags { name } } }`
                }),
            });
            const qdData = await qdRes.json();
            const question = qdData?.data?.question;
            return {
                difficulty: question?.difficulty || "Medium",
                tags: question?.topicTags?.map((t: { name: string }) => t.name) ?? [],
            };
        } catch {
            return { difficulty: "Medium", tags: [] as string[] };
        }
    }));

    // 4. Single batched insert
    if (toCreate.length > 0) {
        await prisma.problem.createMany({
            data: toCreate.map((c, i) => ({
                userId: session.user.id,
                name: c.title,
                platform: "LeetCode",
                link: c.link,
                difficulty: metadata[i].difficulty as "Easy" | "Medium" | "Hard",
                category: metadata[i].tags,
                dateSolved: new Date(c.timestamp * 1000),
                nextReviewDate: new Date(c.timestamp * 1000),
                isStuck: false,
                reviewCount: 0,
            })),
        });
    }
    const synced = toCreate.length;

    // 5. Gap detection: the recent-AC window only holds 20 items, so solves
    // beyond that scroll away between syncs. The profile's total-solved delta
    // since the last sync tells us how many distinct solves happened; anything
    // the window didn't cover is unrecoverable via this API and gets surfaced
    // as a warning instead of silently dropped.
    let missed = 0;
    if (totalSolved !== null && user.leetcodeSolvedCount !== null) {
        missed = Math.max(0, (totalSolved - user.leetcodeSolvedCount) - candidates.length);
    }
    // First sync: there is no previous count, so the gap check above cannot
    // run. Everything beyond the 20-item window is older history the API
    // will never return; say so instead of importing 20 out of 700 silently.
    const older = totalSolved !== null && user.leetcodeSolvedCount === null
        ? Math.max(0, totalSolved - candidates.length)
        : 0;

    // Safely bump the high-water extraction cursor and the solved-count
    // baseline for the next sync's gap check.
    const userUpdate: { leetcodeLastSyncDate?: Date; leetcodeSolvedCount?: number } = {};
    if (newSyncTime > lastSyncTime) {
        userUpdate.leetcodeLastSyncDate = new Date(newSyncTime * 1000);
    }
    if (totalSolved !== null && totalSolved !== user.leetcodeSolvedCount) {
        userUpdate.leetcodeSolvedCount = totalSolved;
    }
    if (Object.keys(userUpdate).length > 0) {
        await prisma.user.update({
            where: { id: session.user.id },
            data: userUpdate,
        });
    }

    return NextResponse.json({
        success: true,
        synced,
        skipped,
        missed,
        older,
        ...(missed > 0 && {
            warning: `${missed} solve${missed === 1 ? "" : "s"} happened since the last sync but scrolled out of LeetCode's 20-item recent list and could not be imported. Add ${missed === 1 ? "it" : "them"} manually, or sync more often.`,
        }),
        ...(older > 0 && {
            warning: `LeetCode only shares your ${candidates.length} most recent solves, so ${older.toLocaleString("en-US")} older ${older === 1 ? "one was" : "ones were"} not imported. Add the ones you want to review on the Add page. From now on, syncing or the browser extension picks up new solves.`,
        }),
    }, { status: 200 });

  } catch (error: unknown) {
    const { status, message } = errorResponse("sync/leetcode", error, "LeetCode sync failed");
    return NextResponse.json({ error: message }, { status });
  }
}

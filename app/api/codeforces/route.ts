import { NextResponse, NextRequest } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { errorResponse, PublicError } from "@/lib/apiError";

interface CfProblem { contestId?: number; index: string; name: string; rating?: number; tags?: string[] }

const GYM_MIN_ID = 100000;
const PROBLEMSET_TTL = 1000 * 60 * 60 * 6;
let problemset: { at: number; byKey: Map<string, CfProblem> } | null = null;

async function cfGet(url: string) {
    const res = await fetch(url, { cache: "no-store" });
    const data = await res.json().catch(() => null);
    if (!data || data.status !== "OK") {
        throw new PublicError(data?.comment || "Codeforces API rejected request. Contest might not exist or isn't public.", 502);
    }
    return data.result;
}

// Regular contests: the whole problem set (~2 MB) is cached per instance.
// Codeforces now refuses contest.standings with from/count for non-gym
// contests, and the full standings are 10+ MB. Gyms are not in the problem
// set but still accept the small standings request.
async function findProblem(contestId: string, index: string): Promise<CfProblem | null> {
    if (Number(contestId) >= GYM_MIN_ID) {
        const result = await cfGet(`https://codeforces.com/api/contest.standings?contestId=${contestId}&from=1&count=1`);
        return (result?.problems as CfProblem[] | undefined)?.find((p) => p.index.toUpperCase() === index) ?? null;
    }
    if (!problemset || Date.now() - problemset.at > PROBLEMSET_TTL) {
        const result = await cfGet("https://codeforces.com/api/problemset.problems");
        const byKey = new Map<string, CfProblem>();
        for (const p of result.problems as CfProblem[]) byKey.set(`${p.contestId}${p.index.toUpperCase()}`, p);
        problemset = { at: Date.now(), byKey };
    }
    return problemset.byKey.get(`${contestId}${index}`) ?? null;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !session.user?.id) {
    return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });
  }

  try {
    const body = await req.json();
    let { identifier } = body;

    if (!identifier || typeof identifier !== "string") {
      return NextResponse.json({ success: false, error: "Identifier is required" }, { status: 400 });
    }

    identifier = identifier.trim();
    let contestId = "";
    let index = "";

    // 1. Try URL parsing: e.g. https://codeforces.com/contest/1234/problem/A or problemset/problem/1234/A
    const urlMatch = identifier.match(/(?:contest|gym|problemset\/problem)\/(\d+)(?:\/problem)?\/([A-Za-z0-9]+)/i);
    if (urlMatch) {
      contestId = urlMatch[1];
      index = urlMatch[2].toUpperCase();
    } else {
      // 2. Try shortcode, e.g. 1234A or 123400A
      const shortCodeMatch = identifier.match(/^(\d+)([A-Za-z0-9]+)$/i);
      if (shortCodeMatch) {
        contestId = shortCodeMatch[1];
        index = shortCodeMatch[2].toUpperCase();
      }
    }

    if (!contestId || !index) {
        return NextResponse.json({ success: false, error: "Could not parse Codeforces contest ID and problem index from URL" }, { status: 400 });
    }
    
    const problem = await findProblem(contestId, index);
    if (!problem) {
        return NextResponse.json({ success: false, error: `Problem ${index} not found in Contest ${contestId}` }, { status: 404 });
    }

    // Prepare response matching the structure expected by the frontend (so it mimics the LeetCode extraction response logic elegantly)
    const rating = problem.rating || null;
    let difficulty = "Medium";
    if (rating) {
        if (rating <= 1200) difficulty = "Easy";
        else if (rating >= 1900) difficulty = "Hard";
    }

    const computedLink = parseInt(contestId) >= 100000 
        ? `https://codeforces.com/gym/${contestId}/problem/${index}`
        : `https://codeforces.com/contest/${contestId}/problem/${index}`;

    return NextResponse.json({ 
        success: true, 
        data: {
            title: problem.name,
            link: computedLink,
            difficulty: difficulty,
            tags: problem.tags || [],
            platformRating: rating,
            platform: "Codeforces"
        }
    });

  } catch (error: unknown) {
    const { status, message } = errorResponse("codeforces", error, "Failed to fetch Codeforces data");
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

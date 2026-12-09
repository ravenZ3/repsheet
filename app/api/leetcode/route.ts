import { NextResponse, NextRequest } from "next/server";
// --- STEP 1: Import authentication tools ---
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { errorResponse, PublicError } from "@/lib/apiError";

// --- The rest of your code is excellent. We just need to wrap it in the security check. ---

const LEETCODE_API_ENDPOINT = "https://leetcode.com/graphql";

// Problem number -> slug, cached per instance. LeetCode blocks the old
// /api/problems/all/ list (403 since late 2026), so numbers are resolved with
// the problem-search query and an exact frontend id match.
const slugById = new Map<string, string>();

async function getSlugFromId(id: string): Promise<string | null> {
  const cached = slugById.get(id);
  if (cached) return cached;

  const response = await fetch(LEETCODE_API_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Referer: "https://leetcode.com/" },
    body: JSON.stringify({
      query: `query problemById($s: String) { questionList(categorySlug: "", limit: 20, skip: 0, filters: { searchKeywords: $s }) { data { questionFrontendId titleSlug } } }`,
      variables: { s: id },
    }),
  });
  if (!response.ok) throw new PublicError(`LeetCode API responded with status ${response.status}`, 502);
  const result = await response.json();
  const questions: { questionFrontendId: string; titleSlug: string }[] = result?.data?.questionList?.data ?? [];
  const match = questions.find((q) => q.questionFrontendId === id);
  if (match) slugById.set(id, match.titleSlug);
  return match?.titleSlug ?? null;
}

export async function POST(req: NextRequest) {
  // --- STEP 2: SECURE THE ENTIRE ROUTE ---
  const session = await getServerSession(authOptions);
  if (!session || !session.user?.id) {
    return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });
  }
  // --- END OF SECURITY CHECK ---

  try {
    // The rest of your logic can now proceed safely
    const body = await req.json();
    let { identifier } = body;

    if (!identifier || typeof identifier !== "string") {
      return NextResponse.json({ success: false, error: "Identifier is required" }, { status: 400 });
    }

    identifier = identifier.trim();
    let titleSlug = "";

    if (/^\d+$/.test(identifier)) {
      const slug = await getSlugFromId(identifier);
      if (!slug) {
        return NextResponse.json({ success: false, error: `Problem with ID ${identifier} not found` }, { status: 404 });
      }
      titleSlug = slug;
    } else {
      // Your logic for handling slugs
      const urlMatch = identifier.match(/leetcode\.com\/problems\/([^\/]+)/);
      titleSlug = urlMatch ? urlMatch[1] : identifier;
    }

    const query = {
      operationName: "questionData",
      variables: { titleSlug },
      query: `query questionData($titleSlug: String!) { question(titleSlug: $titleSlug) { questionId, questionFrontendId, title, titleSlug, isPaidOnly, difficulty, content, topicTags { name, slug } } }`,
    };

    const response = await fetch(LEETCODE_API_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Referer": "https://leetcode.com/" },
      body: JSON.stringify(query),
    });

    if (!response.ok) {
      throw new PublicError(`LeetCode API responded with status ${response.status}`, 502);
    }

    const result = await response.json();
    if (result.errors || !result.data.question) {
      return NextResponse.json({ success: false, error: "Problem not found on LeetCode" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.data.question });
  } catch (error) {
    const { status, message } = errorResponse("leetcode", error, "Failed to fetch LeetCode data");
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
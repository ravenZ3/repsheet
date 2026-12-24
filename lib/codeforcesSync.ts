import { PublicError } from "@/lib/apiError";

export interface CfSubmission {
  id: number;
  verdict?: string;
  creationTimeSeconds: number;
  author?: { participantType?: string };
  problem?: { name?: string; contestId?: number; index?: string; rating?: number; tags?: string[] };
}

const PAGE_SIZE = 1000;
// Upper bound on requests per sync. 10 pages covers 10,000 submissions, more
// than nearly any account submits between syncs, while keeping a first sync
// on a huge account from running unbounded.
export const MAX_PAGES = 10;

type FetchLike = (url: string) => Promise<Response>;

/**
 * Every submission newer than `cursor`, newest first.
 *
 * The old sync read one fixed window of 1000 and jumped the cursor past it, so
 * anything older than the window since the last sync was skipped forever. This
 * pages backwards until it reaches the cursor. If it gives up at MAX_PAGES
 * before reaching it, `complete` is false so the caller can tell the user.
 */
export async function fetchSubmissionsSince(
  handle: string,
  cursor: number,
  doFetch: FetchLike = fetch
): Promise<{ submissions: CfSubmission[]; complete: boolean }> {
  const submissions: CfSubmission[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE + 1;
    const res = await doFetch(
      `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=${from}&count=${PAGE_SIZE}`
    );
    if (!res.ok) throw new PublicError("Codeforces API rejected request", 502);
    const data = await res.json();
    if (data.status !== "OK") throw new PublicError(data.comment || "Codeforces fetch failed", 502);

    const batch: CfSubmission[] = data.result;
    for (const sub of batch) {
      if (sub.id <= cursor) return { submissions, complete: true };
      submissions.push(sub);
    }
    if (batch.length < PAGE_SIZE) return { submissions, complete: true };
  }
  return { submissions, complete: false };
}

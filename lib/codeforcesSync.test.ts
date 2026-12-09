import { describe, it, expect, vi } from "vitest";
import { fetchSubmissionsSince, MAX_PAGES } from "./codeforcesSync";

// Fake Codeforces account whose submission ids run from `total` down to 1.
function account(total: number) {
  return vi.fn(async (url: string) => {
    const q = new URL(url).searchParams;
    const from = Number(q.get("from"));
    const count = Number(q.get("count"));
    const result = [];
    for (let id = total - from + 1; id > Math.max(0, total - from + 1 - count); id--) {
      result.push({ id, verdict: "OK", creationTimeSeconds: id });
    }
    return new Response(JSON.stringify({ status: "OK", result }));
  });
}

describe("fetchSubmissionsSince", () => {
  it("reads past the old 1000-item window back to the cursor", async () => {
    const fetch = account(2500);
    const { submissions, complete } = await fetchSubmissionsSince("tourist", 100, fetch);
    expect(complete).toBe(true);
    expect(submissions).toHaveLength(2400);
    expect(submissions.at(-1)?.id).toBe(101);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("stops on the first page when nothing is new", async () => {
    const fetch = account(500);
    const { submissions, complete } = await fetchSubmissionsSince("x", 500, fetch);
    expect(submissions).toEqual([]);
    expect(complete).toBe(true);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("reads a whole short history on first sync", async () => {
    const { submissions, complete } = await fetchSubmissionsSince("x", 0, account(42));
    expect(submissions).toHaveLength(42);
    expect(complete).toBe(true);
  });

  it("caps the pages and reports the history as incomplete", async () => {
    const fetch = account(MAX_PAGES * 1000 + 5);
    const { submissions, complete } = await fetchSubmissionsSince("x", 0, fetch);
    expect(complete).toBe(false);
    expect(submissions).toHaveLength(MAX_PAGES * 1000);
    expect(fetch).toHaveBeenCalledTimes(MAX_PAGES);
  });

  it("encodes the handle", async () => {
    const fetch = account(1);
    await fetchSubmissionsSince("a&count=1", 0, fetch);
    expect(fetch.mock.calls[0][0]).toContain("handle=a%26count%3D1&");
  });

  it("surfaces Codeforces errors as public messages", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ status: "FAILED", comment: "handle: User not found" })));
    await expect(fetchSubmissionsSince("nobody", 0, fetch)).rejects.toThrow("User not found");
  });
});

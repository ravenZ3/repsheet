import { describe, it, expect, vi, afterEach } from "vitest";
import { rateLimit, limit, clientIp } from "./rateLimit";

afterEach(() => {
  vi.useRealTimers();
});

describe("rateLimit", () => {
  it("allows up to the limit within a window", () => {
    const key = `t1:${Math.random()}`;
    for (let i = 0; i < 5; i++) {
      expect(rateLimit(key, 5, 60_000).ok).toBe(true);
    }
    const blocked = rateLimit(key, 5, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("resets after the window elapses", () => {
    vi.useFakeTimers();
    const key = `t2:${Math.random()}`;
    for (let i = 0; i < 3; i++) rateLimit(key, 3, 1_000);
    expect(rateLimit(key, 3, 1_000).ok).toBe(false);
    vi.advanceTimersByTime(1_001);
    expect(rateLimit(key, 3, 1_000).ok).toBe(true);
  });

  it("tracks keys independently", () => {
    const a = `t3a:${Math.random()}`;
    const b = `t3b:${Math.random()}`;
    expect(rateLimit(a, 1, 60_000).ok).toBe(true);
    expect(rateLimit(a, 1, 60_000).ok).toBe(false);
    expect(rateLimit(b, 1, 60_000).ok).toBe(true);
  });
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for entry", () => {
    const h = new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" });
    expect(clientIp(h)).toBe("1.2.3.4");
  });

  it("falls back to 'unknown'", () => {
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("limit", () => {
  const reply = (results: unknown[]) =>
    vi.fn(async () => new Response(JSON.stringify(results.map((result) => ({ result })))));

  it("uses Redis counts when configured", async () => {
    const fetch = reply([3, 1, 50_000]);
    const res = await limit("k", 5, 60_000, { url: "https://r.test", token: "t", fetch });
    expect(res.ok).toBe(true);
    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://r.test/pipeline");
    expect(JSON.parse(init.body as string)[0]).toEqual(["INCR", "ratelimit:k"]);
  });

  it("blocks over the limit with Retry-After from the key's TTL", async () => {
    const fetch = reply([6, 0, 12_300]);
    const res = await limit("k", 5, 60_000, { url: "https://r.test", token: "t", fetch });
    expect(res).toEqual({ ok: false, retryAfterSeconds: 13 });
  });

  it("falls back to memory when Redis fails", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetch = vi.fn(async () => new Response("down", { status: 503 }));
    const key = `fb:${Math.random()}`;
    const cfg = { url: "https://r.test", token: "t", fetch };
    expect((await limit(key, 1, 60_000, cfg)).ok).toBe(true);
    expect((await limit(key, 1, 60_000, cfg)).ok).toBe(false);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("uses memory when Redis is not configured", async () => {
    const key = `mem:${Math.random()}`;
    expect((await limit(key, 1, 60_000, null)).ok).toBe(true);
    expect((await limit(key, 1, 60_000, null)).ok).toBe(false);
  });
});

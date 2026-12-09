/**
 * Rate limiting for the credentials endpoints (signup, login). bcrypt makes
 * each attempt CPU-expensive, so unthrottled requests are a cheap DoS /
 * enumeration vector.
 *
 * `limit()` uses Upstash Redis when UPSTASH_REDIS_REST_URL and
 * UPSTASH_REDIS_REST_TOKEN are set, so every serverless instance shares one
 * counter. Without them, or if Redis is unreachable, it falls back to the
 * in-memory `rateLimit()`, which is per-instance and therefore best-effort.
 */

interface Window {
  count: number;
  resetAt: number;
}

const windows = new Map<string, Window>();

// Cap the map so a rotating-key attacker can't grow it unboundedly.
const MAX_KEYS = 10_000;

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until the window resets — for a Retry-After header. */
  retryAfterSeconds: number;
}

/**
 * Returns whether the caller identified by `key` (e.g. "signup:<ip>") is under
 * `limit` hits per `windowMs`. Counts the current hit.
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const w = windows.get(key);

  if (!w || now >= w.resetAt) {
    if (windows.size >= MAX_KEYS) {
      // Drop expired windows; if none expired, reset entirely (fail open).
      for (const [k, v] of windows) {
        if (now >= v.resetAt) windows.delete(k);
      }
      if (windows.size >= MAX_KEYS) windows.clear();
    }
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSeconds: 0 };
  }

  w.count++;
  if (w.count > limit) {
    return { ok: false, retryAfterSeconds: Math.ceil((w.resetAt - now) / 1000) };
  }
  return { ok: true, retryAfterSeconds: 0 };
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface RedisConfig {
  url: string;
  token: string;
  fetch?: FetchLike;
}

function redisConfigFromEnv(): RedisConfig | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

/**
 * Fixed-window counter in Redis: INCR the key, set its expiry only when the
 * window starts (NX), and read the remaining time, all in one round trip.
 */
async function redisRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  config: RedisConfig
): Promise<RateLimitResult> {
  const redisKey = `ratelimit:${key}`;
  const doFetch = config.fetch ?? fetch;
  const res = await doFetch(`${config.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify([
      ["INCR", redisKey],
      ["PEXPIRE", redisKey, String(windowMs), "NX"],
      ["PTTL", redisKey],
    ]),
  });
  if (!res.ok) throw new Error(`Upstash responded ${res.status}`);
  const [incr, , pttl] = (await res.json()) as { result?: number; error?: string }[];
  if (typeof incr?.result !== "number") throw new Error(incr?.error ?? "Upstash INCR failed");

  if (incr.result > limit) {
    const ttl = typeof pttl?.result === "number" && pttl.result > 0 ? pttl.result : windowMs;
    return { ok: false, retryAfterSeconds: Math.ceil(ttl / 1000) };
  }
  return { ok: true, retryAfterSeconds: 0 };
}

/**
 * Shared rate limit when Redis is configured, in-memory otherwise. Pass
 * `config` only in tests; production reads it from the environment.
 */
export async function limit(
  key: string,
  max: number,
  windowMs: number,
  config: RedisConfig | null = redisConfigFromEnv()
): Promise<RateLimitResult> {
  if (config) {
    try {
      return await redisRateLimit(key, max, windowMs, config);
    } catch (err) {
      console.error("[rateLimit] Redis unavailable, using in-memory limit:", err);
    }
  }
  return rateLimit(key, max, windowMs);
}

/** Best-effort client IP for rate-limit keys (Vercel sets x-forwarded-for). */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

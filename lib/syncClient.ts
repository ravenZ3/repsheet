export interface ConnectAndSyncInput {
  leetcodeUsername?: string
  codeforcesHandle?: string
}

export type SyncPlatform = "LeetCode" | "Codeforces"

export interface PlatformResult {
  platform: SyncPlatform
  synced: number
  skipped: number
  warning?: string
  /** Set when this platform failed while another one succeeded. */
  error?: string
}

export interface SyncResult {
  synced: number
  skipped: number
  warnings: string[]
  platforms: PlatformResult[]
}

interface SyncResponse {
  synced?: number
  skipped?: number
  warning?: string
  error?: string
}

/** Human-readable step names, shown while each request runs. */
export type SyncStep = "Saving your handles" | `Importing from ${SyncPlatform}`

const ENDPOINT: Record<SyncPlatform, string> = {
  LeetCode: "/api/sync/leetcode",
  Codeforces: "/api/sync/codeforces",
}

export async function connectAndSync(
  input: ConnectAndSyncInput,
  onStep?: (step: SyncStep) => void
): Promise<SyncResult> {
  const lc = input.leetcodeUsername?.trim()
  const cf = input.codeforcesHandle?.trim()

  const patchBody: Record<string, string> = {}
  if (lc) patchBody.leetcodeUsername = lc
  if (cf) patchBody.codeforcesHandle = cf

  onStep?.("Saving your handles")
  const settingsRes = await fetch("/api/settings", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patchBody),
  })
  if (!settingsRes.ok) {
    const err = (await settingsRes.json().catch(() => ({}))) as SyncResponse
    throw new Error(err.error || "Failed to save handles")
  }

  const platforms: PlatformResult[] = []
  for (const platform of [lc && "LeetCode", cf && "Codeforces"].filter(Boolean) as SyncPlatform[]) {
    onStep?.(`Importing from ${platform}`)
    let body: SyncResponse
    try {
      const r = await fetch(ENDPOINT[platform], { method: "POST" })
      body = ((await r.json().catch(() => null)) ?? { error: `${platform} sync failed` }) as SyncResponse
    } catch {
      body = { error: `Couldn't reach the server to sync ${platform}` }
    }
    platforms.push({
      platform,
      synced: body.synced || 0,
      skipped: body.skipped || 0,
      ...(body.warning && { warning: body.warning }),
      ...(body.error && { error: body.error }),
    })
  }

  // Every platform failed: nothing to summarize, so surface it as an error.
  const failed = platforms.filter((p) => p.error)
  if (failed.length > 0 && failed.length === platforms.length) throw new Error(failed[0].error)

  return {
    synced: platforms.reduce((n, p) => n + p.synced, 0),
    skipped: platforms.reduce((n, p) => n + p.skipped, 0),
    warnings: platforms.flatMap((p) => (p.warning ? [p.warning] : [])),
    platforms,
  }
}

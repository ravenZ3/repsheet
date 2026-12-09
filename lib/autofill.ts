/**
 * Add Problem auto-fill: decides which lookup route a typed identifier goes
 * to, and turns the route's answer into form fields. Kept free of React so it
 * can be tested directly.
 */

export type Difficulty = "Easy" | "Medium" | "Hard"

export type AutofillTarget =
  | { ok: true; endpoint: "/api/leetcode" | "/api/codeforces"; identifier: string }
  | { ok: false; error: string }

// Codeforces short codes: contest number + problem letter, optionally with a
// sub-index digit, e.g. 4A, 1850B, 1850B1. A letter is required, so a plain
// LeetCode number such as 15 is never mistaken for one.
const CF_SHORT_CODE = /^\d+[A-Za-z]\d?$/

const LEETCODE_URL_PATTERNS = [
  /leetcode\.com\/problems\/([^/?#]+)/,
  /leetcode\.com\/contest\/[^/]+\/problems\/([^/?#]+)/,
  /leetcode\.com\/explore\/[^/]+\/card\/[^/]+\/[^/]+\/problems\/([^/?#]+)/,
]

export function extractLeetcodeSlugFromUrl(url: string): string | null {
  for (const pattern of LEETCODE_URL_PATTERNS) {
    const match = url.match(pattern)
    if (match) return match[1]
  }
  return null
}

export function resolveAutofillTarget(input: string): AutofillTarget {
  const value = input.trim()
  if (!value) return { ok: false, error: "Enter a LeetCode or Codeforces problem first" }

  if (/codeforces\.com/i.test(value) || CF_SHORT_CODE.test(value)) {
    return { ok: true, endpoint: "/api/codeforces", identifier: value }
  }

  if (/^https?:\/\//i.test(value) || /leetcode\.com/i.test(value)) {
    if (!/leetcode\.com/i.test(value)) {
      return { ok: false, error: "Auto-fill works with LeetCode and Codeforces links" }
    }
    const slug = extractLeetcodeSlugFromUrl(value)
    if (!slug) return { ok: false, error: "Couldn't find a problem in that LeetCode link" }
    return { ok: true, endpoint: "/api/leetcode", identifier: slug }
  }

  // A problem number ("1") or slug. Accept a typed title too: "Two Sum" -> "two-sum".
  if (/^\d+$/.test(value)) return { ok: true, endpoint: "/api/leetcode", identifier: value }
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
  if (!slug) return { ok: false, error: "Enter a LeetCode or Codeforces problem first" }
  return { ok: true, endpoint: "/api/leetcode", identifier: slug }
}

export interface AutofillData {
  title: string
  titleSlug?: string
  difficulty?: string
  link?: string
  platform?: string
  tags?: string[]
  topicTags?: { name: string }[]
}

export interface AutofillFields {
  name: string
  platform: string
  link: string
  difficulty: Difficulty
  category: string
}

const DIFFICULTIES: Difficulty[] = ["Easy", "Medium", "Hard"]

// Codeforces marks some problems with internal tags such as "*special" that
// are not topics.
const isTopic = (tag: string) => tag.trim() !== "" && !tag.startsWith("*")

export function mapAutofillResult(data: AutofillData): AutofillFields {
  const tags = data.tags ?? data.topicTags?.map((t) => t.name) ?? []
  const difficulty = DIFFICULTIES.find((d) => d === data.difficulty) ?? "Medium"
  return {
    name: data.title,
    platform: data.platform ?? "LeetCode",
    link: data.link ?? (data.titleSlug ? `https://leetcode.com/problems/${data.titleSlug}/` : ""),
    difficulty,
    category: tags.filter(isTopic).join(", "),
  }
}

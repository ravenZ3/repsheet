// The two lookup routes behind Add Problem auto-fill, with LeetCode and
// Codeforces faked so the tests run offline.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { NextRequest } from "next/server"

const getServerSession = vi.fn()
vi.mock("next-auth/next", () => ({ getServerSession }))
vi.mock("@/lib/authOptions", () => ({ authOptions: {} }))

const post = (identifier: unknown) =>
  new NextRequest("http://localhost/api", {
    method: "POST",
    body: JSON.stringify({ identifier }),
    headers: { "Content-Type": "application/json" },
  })

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  getServerSession.mockResolvedValue({ user: { id: "me" } })
  fetchMock = vi.fn()
  vi.stubGlobal("fetch", fetchMock)
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.spyOn(console, "log").mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const question = {
  questionFrontendId: "1",
  title: "Two Sum",
  titleSlug: "two-sum",
  difficulty: "Easy",
  topicTags: [{ name: "Array", slug: "array" }],
}

describe("POST /api/leetcode", async () => {
  const { POST } = await import("@/app/api/leetcode/route")

  it("refuses anonymous callers", async () => {
    getServerSession.mockResolvedValue(null)
    expect((await POST(post("two-sum"))).status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("requires an identifier", async () => {
    expect((await POST(post(""))).status).toBe(400)
    expect((await POST(post(42))).status).toBe(400)
  })

  it("looks up a slug", async () => {
    fetchMock.mockResolvedValueOnce(json({ data: { question } }))
    const res = await POST(post("two-sum"))
    expect(res.status).toBe(200)
    expect((await res.json()).data.title).toBe("Two Sum")
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.variables).toEqual({ titleSlug: "two-sum" })
  })

  it("resolves a problem number through the problem list", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json({ data: { questionList: { data: [
          { questionFrontendId: "1001", titleSlug: "grid-illumination" },
          { questionFrontendId: "1", titleSlug: "two-sum" },
        ] } } })
      )
      .mockResolvedValueOnce(json({ data: { question } }))
    const res = await POST(post("1"))
    expect(res.status).toBe(200)
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).variables.titleSlug).toBe("two-sum")
  })

  it("404s for a number with no exact match", async () => {
    fetchMock.mockResolvedValueOnce(json({ data: { questionList: { data: [{ questionFrontendId: "1999", titleSlug: "x" }] } } }))
    expect((await POST(post("99999"))).status).toBe(404)
  })

  it("404s for an unknown problem", async () => {
    fetchMock.mockResolvedValueOnce(json({ data: { question: null } }))
    expect((await POST(post("no-such-problem"))).status).toBe(404)
  })

  it("reports LeetCode being down without leaking internals", async () => {
    fetchMock.mockResolvedValueOnce(json({}, 503))
    const res = await POST(post("two-sum"))
    expect(res.status).toBe(502)
    expect((await res.json()).error).toBe("LeetCode API responded with status 503")
  })
})

describe("POST /api/codeforces", () => {
  // Fresh module per test so the cached problem set does not leak between them.
  const load = async () => {
    vi.resetModules()
    return (await import("@/app/api/codeforces/route")).POST
  }
  const problemset = (problems: unknown[]) => json({ status: "OK", result: { problems } })
  const watermelon = { contestId: 4, index: "A", name: "Watermelon", rating: 800, tags: ["math"] }

  it("refuses anonymous callers", async () => {
    const POST = await load()
    getServerSession.mockResolvedValue(null)
    expect((await POST(post("4A"))).status).toBe(401)
  })

  it.each(["4A", "4a", "https://codeforces.com/problemset/problem/4/A", "https://codeforces.com/contest/4/problem/A"])(
    "looks up %s in the problem set",
    async (input) => {
      const POST = await load()
      fetchMock.mockResolvedValueOnce(problemset([{ ...watermelon, index: "B", name: "Other" }, watermelon]))
      const res = await POST(post(input))
      expect(res.status).toBe(200)
      expect(fetchMock.mock.calls[0][0]).toBe("https://codeforces.com/api/problemset.problems")
      expect((await res.json()).data).toMatchObject({
        title: "Watermelon",
        link: "https://codeforces.com/contest/4/problem/A",
        difficulty: "Easy",
        platform: "Codeforces",
      })
    }
  )

  it("caches the problem set between lookups", async () => {
    const POST = await load()
    fetchMock.mockResolvedValueOnce(problemset([watermelon, { contestId: 1, index: "A", name: "Theatre Square", rating: 1000 }]))
    expect((await POST(post("4A"))).status).toBe(200)
    expect((await POST(post("1A"))).status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("uses the small standings request for gym contests", async () => {
    const POST = await load()
    fetchMock.mockResolvedValueOnce(problemset([{ index: "C", name: "Gym one" }]))
    const res = await POST(post("https://codeforces.com/gym/104114/problem/c"))
    expect(fetchMock.mock.calls[0][0]).toContain("contest.standings?contestId=104114&from=1&count=1")
    expect((await res.json()).data.link).toBe("https://codeforces.com/gym/104114/problem/C")
  })

  it("maps ratings to difficulty", async () => {
    const POST = await load()
    fetchMock.mockResolvedValueOnce(problemset([{ contestId: 1, index: "A", name: "Hard one", rating: 2400 }]))
    expect((await (await POST(post("1A"))).json()).data.difficulty).toBe("Hard")
  })

  it("rejects input it cannot parse", async () => {
    const POST = await load()
    expect((await POST(post("not a problem"))).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("404s when there is no such problem", async () => {
    const POST = await load()
    fetchMock.mockResolvedValueOnce(problemset([watermelon]))
    expect((await POST(post("4Z"))).status).toBe(404)
  })

  it("passes Codeforces' own error message through", async () => {
    const POST = await load()
    fetchMock.mockResolvedValueOnce(json({ status: "FAILED", comment: "contestId: Contest with id 999999 not found" }, 400))
    const res = await POST(post("999999A"))
    expect(res.status).toBe(502)
    expect((await res.json()).error).toContain("not found")
  })
})

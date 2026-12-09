// Ownership (IDOR) checks: every route that reads or writes a problem by id
// must scope the query to the signed-in user, and must refuse anonymous calls.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getServerSession = vi.fn();
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/authOptions", () => ({ authOptions: {} }));

const prisma = {
  problem: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  user: { findUnique: vi.fn() },
};
vi.mock("@/lib/prisma", () => ({ default: prisma }));

const ME = "user-me";
const PROBLEM = "problem-owned-by-someone-else";

const signedIn = () => getServerSession.mockResolvedValue({ user: { id: ME } });
const anonymous = () => getServerSession.mockResolvedValue(null);
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const jsonReq = (method: string, body?: unknown) =>
  new NextRequest("http://localhost/api", {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/problem/[id]", async () => {
  const { GET } = await import("@/app/api/problem/[id]/route");

  it("rejects anonymous callers", async () => {
    anonymous();
    expect((await GET(jsonReq("GET"), params(PROBLEM))).status).toBe(401);
    expect(prisma.problem.findFirst).not.toHaveBeenCalled();
  });

  it("scopes the lookup to the caller and 404s on someone else's problem", async () => {
    signedIn();
    prisma.problem.findFirst.mockResolvedValue(null);
    const res = await GET(jsonReq("GET"), params(PROBLEM));
    expect(res.status).toBe(404);
    expect(prisma.problem.findFirst).toHaveBeenCalledWith({ where: { id: PROBLEM, userId: ME } });
  });
});

describe("PATCH /api/problem/[id]", async () => {
  const { PATCH } = await import("@/app/api/problem/[id]/route");

  it("rejects anonymous callers", async () => {
    anonymous();
    expect((await PATCH(jsonReq("PATCH", { notes: "x" }), params(PROBLEM))).status).toBe(401);
    expect(prisma.problem.updateMany).not.toHaveBeenCalled();
  });

  it("only updates rows the caller owns", async () => {
    signedIn();
    prisma.problem.updateMany.mockResolvedValue({ count: 0 });
    const res = await PATCH(jsonReq("PATCH", { notes: "hijack" }), params(PROBLEM));
    expect(res.status).toBe(404);
    expect(prisma.problem.updateMany).toHaveBeenCalledWith({
      where: { id: PROBLEM, userId: ME },
      data: { notes: "hijack" },
    });
    expect(prisma.problem.findUnique).not.toHaveBeenCalled();
  });

  it("drops fields outside the allowlist, such as userId", async () => {
    signedIn();
    prisma.problem.updateMany.mockResolvedValue({ count: 1 });
    prisma.problem.findUnique.mockResolvedValue({ id: PROBLEM });
    await PATCH(jsonReq("PATCH", { notes: "ok", userId: "attacker" }), params(PROBLEM));
    expect(prisma.problem.updateMany.mock.calls[0][0].data).toEqual({ notes: "ok" });
  });
});

describe("DELETE /api/review/delete", async () => {
  const { DELETE } = await import("@/app/api/review/delete/route");

  it("rejects anonymous callers", async () => {
    anonymous();
    expect((await DELETE(jsonReq("DELETE", { id: PROBLEM }))).status).toBe(401);
    expect(prisma.problem.deleteMany).not.toHaveBeenCalled();
  });

  it("only deletes rows the caller owns", async () => {
    signedIn();
    prisma.problem.deleteMany.mockResolvedValue({ count: 0 });
    const res = await DELETE(jsonReq("DELETE", { id: PROBLEM }));
    expect(res.status).toBe(404);
    expect(prisma.problem.deleteMany).toHaveBeenCalledWith({ where: { id: PROBLEM, userId: ME } });
  });
});

describe("POST /review/mark", async () => {
  const { POST } = await import("@/app/review/mark/route");

  it("rejects anonymous callers", async () => {
    anonymous();
    expect((await POST(jsonReq("POST", { id: PROBLEM, rating: 3 }))).status).toBe(401);
  });

  it("will not rate someone else's problem", async () => {
    signedIn();
    prisma.problem.findFirst.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    const res = await POST(jsonReq("POST", { id: PROBLEM, rating: 3 }));
    expect(res.status).toBe(404);
    expect(prisma.problem.findFirst.mock.calls[0][0].where).toEqual({ id: PROBLEM, userId: ME });
    expect(prisma.problem.updateMany).not.toHaveBeenCalled();
  });
});

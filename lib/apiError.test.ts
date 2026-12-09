import { describe, it, expect, vi, afterEach } from "vitest";
import { PublicError, errorResponse, reportError } from "./apiError";

afterEach(() => vi.restoreAllMocks());

describe("errorResponse", () => {
  it("passes public messages through with their status", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(errorResponse("x", new PublicError("username not found", 404))).toEqual({
      status: 404,
      message: "username not found",
    });
    expect(log).not.toHaveBeenCalled();
  });

  it("hides internal messages and logs them with a matching ref", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = errorResponse("sync", new Error("Prisma: connection string mongodb://user:pw@host"), "Sync failed");
    expect(res.status).toBe(500);
    expect(res.message).not.toContain("mongodb");
    const ref = /ref ([0-9a-f]{8})/.exec(res.message)?.[1];
    expect(ref).toBeTruthy();
    const line = JSON.parse(log.mock.calls[0][0] as string);
    expect(line).toMatchObject({ level: "error", context: "sync", ref });
  });

  it("handles non-Error throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(reportError("x", "plain string").message).toBe("plain string");
  });
});

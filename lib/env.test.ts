import { describe, it, expect } from "vitest";
import { parseEnv } from "./env";

const complete = {
  DATABASE_URL: "mongodb://localhost:27017/test",
  NEXTAUTH_SECRET: "secret-value",
  GITHUB_ID: "gh-id",
  GITHUB_SECRET: "gh-secret",
  GOOGLE_CLIENT_ID: "g-id",
  GOOGLE_CLIENT_SECRET: "g-secret",
};

describe("parseEnv", () => {
  it("returns the variables when all are present", () => {
    expect(parseEnv(complete)).toEqual(complete);
  });

  it("names every missing variable", () => {
    const partial = { ...complete, GITHUB_SECRET: undefined, NEXTAUTH_SECRET: undefined };
    expect(() => parseEnv(partial)).toThrow(/GITHUB_SECRET/);
    expect(() => parseEnv(partial)).toThrow(/NEXTAUTH_SECRET/);
  });

  it("treats an empty string as missing", () => {
    expect(() => parseEnv({ ...complete, DATABASE_URL: "" })).toThrow(/DATABASE_URL/);
  });

  it("never puts secret values in the error", () => {
    try {
      parseEnv({ ...complete, GOOGLE_CLIENT_ID: "" });
      throw new Error("expected parseEnv to throw");
    } catch (e) {
      expect(String(e)).not.toContain("secret-value");
      expect(String(e)).not.toContain("gh-secret");
    }
  });
});

// @vitest-environment happy-dom
// The adapters hold all the fragile DOM knowledge for LeetCode and Codeforces.
// These tests pin down URL matching, scraping and the "fire once per accepted
// verdict" contract, so a selector fix cannot silently break them.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

interface Adapter {
  name: string;
  matches(url: string): boolean;
  scrapeProblem(): Record<string, unknown>;
  watchVerdict(onAccepted: () => void): () => void;
}

const g = globalThis as unknown as { RS_ADAPTERS?: Adapter[]; happyDOM: { setURL(u: string): void } };

function load(file: string): Adapter {
  g.RS_ADAPTERS = [];
  new Function(readFileSync(join(__dirname, "../../extension/src/adapters", file), "utf8"))();
  return g.RS_ADAPTERS[0];
}

const setURL = (url: string) => g.happyDOM.setURL(url);
const tick = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  document.body.innerHTML = "";
  document.title = "";
});

describe("LeetCode adapter", () => {
  const lc = load("leetcode.js");

  it("matches problem pages only on the real domain", () => {
    expect(lc.matches("https://leetcode.com/problems/two-sum/")).toBe(true);
    expect(lc.matches("https://www.leetcode.com/problems/two-sum/description/")).toBe(true);
    expect(lc.matches("https://notleetcode.com/problems/two-sum/")).toBe(false);
    expect(lc.matches("https://leetcode.com/contest/")).toBe(false);
  });

  it("scrapes name, difficulty, tags and a canonical link", () => {
    setURL("https://leetcode.com/problems/two-sum/submissions/123/");
    document.title = "Two Sum - LeetCode";
    document.body.innerHTML = `
      <div><span>Easy</span></div>
      <a href="/tag/array/">Array</a><a href="/tag/hash-table/">Hash Table</a>`;
    expect(lc.scrapeProblem()).toEqual({
      name: "Two Sum",
      platform: "LeetCode",
      link: "https://leetcode.com/problems/two-sum/",
      difficulty: "Easy",
      tags: ["Array", "Hash Table"],
    });
  });

  it("falls back to the slug when the title is empty", () => {
    setURL("https://leetcode.com/problems/valid-parentheses/");
    expect(lc.scrapeProblem().name).toBe("valid parentheses");
  });

  it("fires once per accepted verdict and re-arms after it clears", async () => {
    const onAccepted = vi.fn();
    const stop = lc.watchVerdict(onAccepted);
    const verdict = document.createElement("div");
    verdict.setAttribute("data-e2e-locator", "submission-result");
    verdict.textContent = "Accepted";
    document.body.appendChild(verdict);
    await tick();
    verdict.textContent = "Accepted ";
    await tick();
    expect(onAccepted).toHaveBeenCalledTimes(1);

    verdict.textContent = "Wrong Answer";
    await tick();
    verdict.textContent = "Accepted";
    await tick();
    expect(onAccepted).toHaveBeenCalledTimes(2);
    stop();
  });
});

describe("Codeforces adapter", () => {
  const cf = load("codeforces.js");

  it("matches the real domain only", () => {
    expect(cf.matches("https://codeforces.com/problemset/problem/4/A")).toBe(true);
    expect(cf.matches("https://www.codeforces.com/contest/1/problem/A")).toBe(true);
    expect(cf.matches("https://fakecodeforces.com/problemset/problem/4/A")).toBe(false);
  });

  it("reads the rating and tags from the statement page", () => {
    setURL("https://codeforces.com/problemset/problem/4/A/");
    document.body.innerHTML = `
      <div class="problem-statement"><div class="header"><div class="title">A. Watermelon</div></div></div>
      <span class="tag-box">brute force</span><span class="tag-box">math</span><span class="tag-box">*800</span>`;
    expect(cf.scrapeProblem()).toEqual({
      name: "A. Watermelon",
      platform: "Codeforces",
      link: "https://codeforces.com/problemset/problem/4/A",
      difficulty: undefined,
      platformRating: 800,
      tags: ["brute force", "math"],
    });
  });

  it("sends only name and link when no statement is on the page", () => {
    setURL("https://codeforces.com/submissions/someone");
    document.title = "Submissions - Codeforces";
    document.body.innerHTML = `<span class="tag-box">*1500</span>`;
    const p = cf.scrapeProblem();
    expect(p.name).toBe("Submissions");
    expect(p.platformRating).toBeUndefined();
    expect(p.tags).toEqual([]);
  });

  it("fires once per accepted verdict", async () => {
    const onAccepted = vi.fn();
    const stop = cf.watchVerdict(onAccepted);
    document.body.innerHTML = `<span class="verdict-accepted">Accepted</span>`;
    await tick();
    document.body.appendChild(document.createElement("p"));
    await tick();
    expect(onAccepted).toHaveBeenCalledTimes(1);
    stop();
  });
});

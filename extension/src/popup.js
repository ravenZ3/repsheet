// Popup: shows the due/reviewed summary and a scrollable list of the problems
// in the current queue (the active focus's queue when focused, otherwise the
// due-today problems). Each row links straight to the problem so the website
// can be skipped. The last summary is cached so the list paints instantly while
// a fresh one loads. All API access goes through the background worker.
const RS = globalThis.browser || globalThis.chrome;
const BASE_URL = "https://repsheet.vercel.app";
const CACHE_KEY = "rs_summary";

function show(id) {
  for (const el of document.querySelectorAll("#loading, #signedout, #content")) {
    el.classList.add("hidden");
  }
  document.getElementById(id).classList.remove("hidden");
}

// Recall (0..1) → a coarse tier used for the badge color.
function recallTier(recall) {
  if (recall < 0.5) return "low";
  if (recall < 0.8) return "mid";
  return "high";
}

// Ledger row: dim index, name, right-aligned colored figure (recall % or
// difficulty letter). Shared by both sections.
function ledgerRow(index, name, figure, url) {
  const row = document.createElement("button");
  row.className = "row";
  row.title = `Open ${name}`;

  const idx = document.createElement("span");
  idx.className = "row-idx";
  idx.textContent = String(index);

  const label = document.createElement("span");
  label.className = "row-name";
  label.textContent = name;

  row.append(idx, label, figure);
  row.addEventListener("click", () =>
    RS.tabs.create({ url: url || BASE_URL + "/review" })
  );
  return row;
}

function renderProblemList(problems, activeFocus) {
  const wrap = document.getElementById("problemList");
  const count = document.getElementById("queueCount");
  wrap.innerHTML = "";
  count.textContent = problems && problems.length > 0 ? String(problems.length) : "";
  if (!problems || problems.length === 0) {
    const hint = document.createElement("p");
    hint.className = "muted list-empty";
    hint.textContent = activeFocus
      ? "All caught up in this focus 🎉"
      : "Nothing in the queue right now.";
    wrap.appendChild(hint);
    return;
  }
  problems.forEach((p, i) => {
    const recall = document.createElement("span");
    recall.className = `row-fig ${recallTier(p.recall)}`;
    recall.textContent = `${Math.round(p.recall * 100)}%`;
    wrap.appendChild(ledgerRow(i + 1, p.name, recall, p.url));
  });
}

// The "pick next" list — shown only in focus mode when there are still
// catalog problems left to attempt. Difficulty renders as a single letter.
function renderUnsolved(unsolved, activeFocus) {
  const section = document.getElementById("unsolvedSection");
  const wrap = document.getElementById("unsolvedList");
  const count = document.getElementById("unsolvedCount");
  wrap.innerHTML = "";
  if (!activeFocus || !unsolved || unsolved.length === 0) {
    section.classList.add("hidden");
    return;
  }
  count.textContent = String(unsolved.length);
  unsolved.forEach((p, i) => {
    const diff = document.createElement("span");
    diff.className = `row-fig row-diff ${(p.difficulty || "").toLowerCase()}`;
    diff.textContent = (p.difficulty || "").charAt(0).toUpperCase();
    wrap.appendChild(ledgerRow(i + 1, p.name, diff, p.url));
  });
  section.classList.remove("hidden");
}

// The queue section's header carries the context: the active focus label, or
// plain "Due today".
function renderQueueTitle(activeFocus) {
  const title = document.getElementById("queueTitle");
  title.textContent = activeFocus ? activeFocus.label : "Due today";
}

function applySummary(summary) {
  document.getElementById("due").textContent = summary.dueToday ?? 0;
  document.getElementById("reviewed").textContent = summary.reviewedToday ?? 0;
  document.getElementById("backlog").textContent = summary.backlog ?? 0;
  renderProblemList(summary.problems, summary.activeFocus);
  renderUnsolved(summary.unsolved, summary.activeFocus);
  renderQueueTitle(summary.activeFocus);
}

async function readCache() {
  try {
    const stored = await RS.storage.local.get(CACHE_KEY);
    return stored && stored[CACHE_KEY] ? stored[CACHE_KEY] : null;
  } catch (e) {
    return null;
  }
}

function writeCache(summary) {
  try {
    RS.storage.local.set({ [CACHE_KEY]: summary });
  } catch (e) {
    /* best-effort */
  }
}

// Fetches a fresh summary, repaints, and updates the cache.
async function refresh() {
  const summary = await RS.runtime.sendMessage({ type: "summary" });
  if (!summary || summary.error === "Unauthorized" || !summary.success) {
    show("signedout");
    return;
  }
  applySummary(summary);
  writeCache(summary);
  show("content");
}

// Paint the cached list immediately (if any), then refresh in the background.
async function init() {
  const cached = await readCache();
  if (cached) {
    applySummary(cached);
    show("content");
  }
  await refresh();
}

// The gear opens the focus picker as its own popup window, offset to the
// left of this one. Opening it steals focus, which auto-closes this popup —
// the two are separate windows by design.
document.getElementById("settings").addEventListener("click", () => {
  const width = 230;
  const height = 320;
  RS.windows.create({
    url: RS.runtime.getURL("src/focus.html"),
    type: "popup",
    width,
    height,
    left: Math.max(0, window.screenX - width - 8),
    top: Math.max(0, window.screenY),
  });
});

document.getElementById("open").addEventListener("click", () => {
  RS.tabs.create({ url: BASE_URL + "/dashboard" });
});
document.getElementById("signin").addEventListener("click", async () => {
  await RS.runtime.sendMessage({ type: "signin" });
});

const refreshBtn = document.getElementById("refresh");
refreshBtn.addEventListener("click", async () => {
  refreshBtn.classList.add("spin");
  await refresh();
  // Also nudge the badge to recompute against the latest state.
  RS.runtime.sendMessage({ type: "refreshBadge" });
  setTimeout(() => refreshBtn.classList.remove("spin"), 600);
});

init();

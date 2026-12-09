// Floating FSRS rating overlay, injected on the problem page after an
// "Accepted" verdict. Rendered inside a Shadow DOM so the host site's CSS
// cannot affect it. Exposes globalThis.RS_Overlay.
(function () {
  // Mirrors RATING_OPTIONS in components/ProblemReviewCard.tsx: one circle per
  // FSRS rating on a white-to-dark gradient (darker = struggled more).
  const RATINGS = [
    { label: "Again (Forgot)", value: 1, bg: "#262626", text: "#ffffff" },
    { label: "Hard", value: 2, bg: "#737373", text: "#ffffff" },
    { label: "Good", value: 3, bg: "#d4d4d4", text: "#1a1a1a" },
    { label: "Easy", value: 4, bg: "#ffffff", text: "#1a1a1a" },
  ];
  const PIXEL = '"Silkscreen", ui-monospace, "SF Mono", Menlo, Consolas, monospace';

  const STYLE = `
    :host { all: initial; }
    .card {
      position: fixed; bottom: 20px; right: 20px; z-index: 2147483647;
      width: 300px; padding: 16px; border-radius: 14px;
      background: #111; color: #fff; box-shadow: 0 10px 40px rgba(0,0,0,.5);
      border: 1px solid rgba(255,255,255,.1);
      font-family: -apple-system, system-ui, sans-serif;
    }
    .head { display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; }
    .brand { font-size:12px; font-weight:700; letter-spacing:.05em; color:#a855f7; text-transform:uppercase; }
    .close { cursor:pointer; color:#888; font-size:16px; line-height:1; background:none; border:none; }
    .name { font-size:13px; color:#ccc; margin-bottom:12px; line-height:1.3; word-break:break-word; }
    .pixel { font-family: ${PIXEL}; }
    .actions { display:flex; align-items:center; gap:8px; }
    .label {
      flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
      font-size:10px; letter-spacing:.04em; color:#aaa;
    }
    .btns { display:flex; align-items:center; gap:8px; }
    .btn {
      cursor:pointer; width:34px; height:34px; border-radius:50%; flex:none;
      display:flex; align-items:center; justify-content:center;
      font-size:13px; border:1px solid rgba(255,255,255,.18);
      transition:transform .12s;
    }
    .btn:active { transform:scale(.9); }
    .btn.sel { border-color:#3b82f6; box-shadow:0 0 0 2px rgba(59,130,246,.5); transform:scale(1.1); }
    .btn:disabled, .confirm:disabled { opacity:.4; cursor:default; }
    .confirm {
      cursor:pointer; flex:none; width:34px; height:34px; border-radius:6px;
      display:flex; align-items:center; justify-content:center;
      background:#fff; color:#000; border:none; font-size:16px; font-weight:700;
      margin-left:auto;
    }
    .confirm:hover:not(:disabled) { background:rgba(255,255,255,.9); }
    .status { margin-top:10px; font-size:12px; color:#22c55e; min-height:16px; }
    .status.err { color:#ef4444; }
  `;

  let hostEl = null;

  function remove() {
    if (hostEl) {
      hostEl.remove();
      hostEl = null;
    }
  }

  function show(problem, onRate) {
    remove();
    hostEl = document.createElement("div");
    const shadow = hostEl.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = STYLE;
    shadow.appendChild(style);

    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="head">
        <span class="brand">Repsheet · Solved</span>
        <button class="close" title="Dismiss">✕</button>
      </div>
      <div class="name"></div>
      <div class="actions">
        <div class="btns"></div>
        <span class="label pixel"></span>
        <button class="confirm" title="Save rating" disabled>✓</button>
      </div>
      <div class="status"></div>
    `;
    card.querySelector(".name").textContent = problem.name;
    card.querySelector(".close").addEventListener("click", remove);

    const btns = card.querySelector(".btns");
    const label = card.querySelector(".label");
    const confirm = card.querySelector(".confirm");
    const status = card.querySelector(".status");
    let selected = null;

    const setBusy = (busy) => {
      btns.querySelectorAll("button").forEach((x) => (x.disabled = busy));
      confirm.disabled = busy || !selected;
    };

    RATINGS.forEach((r) => {
      const b = document.createElement("button");
      b.className = "btn pixel";
      b.style.background = r.bg;
      b.style.color = r.text;
      b.title = r.label;
      b.textContent = String(r.value);
      b.addEventListener("click", () => {
        selected = r;
        btns.querySelectorAll(".btn").forEach((x) => x.classList.remove("sel"));
        b.classList.add("sel");
        label.textContent = r.label;
        confirm.disabled = false;
      });
      btns.appendChild(b);
    });

    confirm.addEventListener("click", async () => {
      if (!selected) return;
      setBusy(true);
      status.className = "status";
      status.textContent = "Saving…";
      try {
        const result = await onRate(selected.value);
        if (result && result.success) {
          status.textContent = result.deduped ? "✓ Already logged" : "✓ Scheduled";
          setTimeout(remove, 1500);
        } else {
          throw new Error((result && result.message) || "Failed");
        }
      } catch (e) {
        status.className = "status err";
        status.textContent = e && e.message === "Unauthorized"
          ? "Sign in on repsheet.vercel.app first"
          : "Couldn't save, try again";
        setBusy(false);
      }
    });

    shadow.appendChild(card);
    document.body.appendChild(hostEl);
  }

  // Passive card shown when the problem was already captured recently — no
  // rating prompt, so the same solve can't be double-rated.
  function showLogged(problem) {
    remove();
    hostEl = document.createElement("div");
    const shadow = hostEl.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = STYLE;
    shadow.appendChild(style);

    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="head">
        <span class="brand">Repsheet · Logged</span>
        <button class="close" title="Dismiss">✕</button>
      </div>
      <div class="name"></div>
      <div class="status">✓ Already logged, no need to rate again</div>
    `;
    card.querySelector(".name").textContent = problem.name;
    card.querySelector(".close").addEventListener("click", remove);

    shadow.appendChild(card);
    document.body.appendChild(hostEl);
    setTimeout(remove, 2500);
  }

  globalThis.RS_Overlay = { show, showLogged, remove };
})();

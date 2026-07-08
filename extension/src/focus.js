// Focus picker window. Opened by the popup's gear button as its own small
// popup; mirrors the website's pattern selection. Picking an option saves it
// server-side (the badge and the main popup pick it up on their next refresh).
const RS = globalThis.browser || globalThis.chrome;

function renderFocusOptions(data) {
  const wrap = document.getElementById("focusOptions");
  wrap.innerHTML = "";

  const option = (label, tag) => {
    const row = document.createElement("button");
    row.className = "row" + ((data.activeFocus ?? null) === tag ? " active" : "");
    const name = document.createElement("span");
    name.className = "row-name";
    name.textContent = label;
    const check = document.createElement("span");
    check.className = "panel-check";
    check.textContent = "●";
    row.append(name, check);
    row.addEventListener("click", () => pickFocus(tag));
    return row;
  };

  wrap.appendChild(option("Due today", null));
  for (const o of data.options || []) {
    wrap.appendChild(option(o.label, o.tag));
  }
  if (!data.options || data.options.length === 0) {
    const hint = document.createElement("p");
    hint.className = "muted list-empty";
    hint.textContent = "Pin patterns in RepSheet settings to focus on them here.";
    wrap.appendChild(hint);
  }
}

async function loadFocusOptions() {
  const wrap = document.getElementById("focusOptions");
  const data = await RS.runtime.sendMessage({ type: "focusOptions" });
  if (!data || !data.success) {
    wrap.innerHTML = '<p class="muted list-empty">Couldn’t load focuses. Sign in on the website and try again.</p>';
    return;
  }
  renderFocusOptions(data);
}

async function pickFocus(tag) {
  const result = await RS.runtime.sendMessage({ type: "setFocus", activeFocus: tag });
  if (!result || !result.success) return;
  await loadFocusOptions();
  // Selection saved and confirmed by the repaint; this window's job is done.
  setTimeout(() => window.close(), 350);
}

loadFocusOptions();

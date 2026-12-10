(() => {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const state = { changes: [], words: [], byId: {}, selected: "all" };

  // ---------- helpers ----------
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k === "style") node.style.cssText = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    for (const c of children.flat()) {
      if (c != null) node.append(c instanceof Node ? c : document.createTextNode(c));
    }
    return node;
  };

  const colorOf = (id) => `var(--c-${id})`;

  // Wrap the spans listed in `spans` ([{text, id}]) in <mark> elements.
  function highlight(text, spans) {
    const ranges = [];
    for (const { text: sub, id } of spans) {
      const i = text.indexOf(sub);
      if (i >= 0) ranges.push({ start: i, end: i + sub.length, id });
    }
    ranges.sort((a, b) => a.start - b.start);
    const out = [];
    let pos = 0;
    for (const r of ranges) {
      if (r.start < pos) continue; // skip overlaps
      if (r.start > pos) out.push(text.slice(pos, r.start));
      out.push(el("mark", { class: "hl", style: `--c:${colorOf(r.id)}`, title: state.byId[r.id].name },
        text.slice(r.start, r.end)));
      pos = r.end;
    }
    if (pos < text.length) out.push(text.slice(pos));
    return out;
  }

  // Build the "LATIN → spanish" line, highlighting the given change ids.
  function pairLine(word, ids) {
    const latSpans = ids.map((id) => ({ text: word.highlights[id][0], id }));
    const espSpans = ids.map((id) => ({ text: word.highlights[id][1], id }));
    return el("div", { class: "pair" },
      el("span", { class: "latin", lang: "la" }, highlight(word.latin, latSpans)),
      el("span", { class: "arrow", "aria-hidden": "true" }, "→"),
      el("span", { class: "visually-hidden" }, " became "),
      el("span", { class: "spanish", lang: "es" }, highlight(word.spanish, espSpans)));
  }

  // ---------- tabs ----------
  function setMode(mode) {
    for (const m of ["explore", "quiz"]) {
      const on = m === mode;
      const tab = $(`#tab-${m}`);
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      $(`#panel-${m}`).hidden = !on;
    }
    if (location.hash !== `#${mode}`) history.replaceState(null, "", `#${mode}`);
    if (mode === "quiz" && window.Quiz) window.Quiz.ensureStarted();
  }

  function initTabs() {
    const tabs = [$("#tab-explore"), $("#tab-quiz")];
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => setMode(tab.id.replace("tab-", "")));
      tab.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
        next.focus();
        next.click();
      });
    });
  }

  // ---------- explore ----------
  function renderChips() {
    const box = $("#change-chips");
    box.replaceChildren();
    box.append(el("button", {
      class: "chip all", "aria-pressed": String(state.selected === "all"),
      onclick: () => select("all"),
    }, "All words ", el("span", { class: "count" }, String(state.words.length))));

    for (const c of state.changes) {
      const n = state.words.filter((w) => w.changes.includes(c.id)).length;
      box.append(el("button", {
        class: "chip", style: `--c:${colorOf(c.id)}`,
        "aria-pressed": String(state.selected === c.id),
        onclick: () => select(c.id),
      }, c.rule, " ", el("span", { class: "count" }, String(n))));
    }
  }

  function renderInfo() {
    const box = $("#change-info");
    if (state.selected === "all") {
      box.style.removeProperty("--c");
      box.replaceChildren(
        el("h3", {}, "All words"),
        el("p", {}, "Pick a sound change above to see every word that shows it. Coloured highlights mark where each change happened."));
      return;
    }
    const c = state.byId[state.selected];
    box.style.setProperty("--c", colorOf(c.id));
    box.replaceChildren(
      el("h3", {}, c.name),
      el("p", { class: "rule" }, c.rule),
      el("p", {}, c.explanation));
  }

  function wordCard(w) {
    const ids = state.selected === "all" ? w.changes : [state.selected];
    return el("li", { class: "word-card" },
      pairLine(w, ids),
      el("p", { class: "gloss" }, `‘${w.gloss}’`),
      el("div", { class: "tags" }, w.changes.map((id) =>
        el("button", {
          class: "tag", style: `--c:${colorOf(id)}`, title: `Show all words with: ${state.byId[id].name}`,
          onclick: () => { select(id); $("#change-info").scrollIntoView({ behavior: "smooth", block: "nearest" }); },
        }, state.byId[id].rule))),
      el("p", { class: "note" }, w.note));
  }

  function renderWords() {
    const list = state.selected === "all"
      ? state.words
      : state.words.filter((w) => w.changes.includes(state.selected));
    $("#word-list").replaceChildren(...list.map(wordCard));
  }

  function select(id) {
    state.selected = id;
    renderChips();
    renderInfo();
    renderWords();
  }

  // ---------- boot ----------
  async function boot() {
    initTabs();
    try {
      const res = await fetch("data/words.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.changes = data.changes;
      state.words = data.words;
      state.byId = Object.fromEntries(data.changes.map((c) => [c.id, c]));
    } catch (err) {
      const box = $("#load-error");
      box.hidden = false;
      box.textContent = `Couldn't load data/words.json (${err.message}). If you opened this file directly from disk, serve the folder over HTTP instead (for example: python3 -m http.server).`;
      return;
    }
    select("all");
    setMode(location.hash === "#quiz" ? "quiz" : "explore");
  }

  // expose a few helpers for the quiz module
  window.LS = { state, el, pairLine, colorOf };
  document.addEventListener("DOMContentLoaded", boot);
})();

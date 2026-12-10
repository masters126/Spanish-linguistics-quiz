(() => {
  "use strict";

  const ROUND_LENGTH = 10;
  const $ = (sel) => document.querySelector(sel);
  const quiz = { started: false, queue: [], index: 0, score: 0, answered: false };

  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function startRound() {
    const { state } = window.LS;
    quiz.queue = shuffle(state.words).slice(0, Math.min(ROUND_LENGTH, state.words.length));
    quiz.index = 0;
    quiz.score = 0;
    quiz.started = true;
    renderQuestion();
  }

  function updateMeta() {
    $("#quiz-progress").textContent = quiz.index < quiz.queue.length
      ? `Question ${quiz.index + 1} of ${quiz.queue.length}` : "Round complete";
    $("#quiz-score").textContent = `Score: ${quiz.score}`;
  }

  function renderQuestion() {
    const { el } = window.LS;
    const word = quiz.queue[quiz.index];
    quiz.answered = false;
    updateMeta();

    const options = shuffle([word.spanish, ...word.distractors]);
    const body = $("#quiz-body");
    body.replaceChildren(
      el("div", { class: "prompt" },
        el("p", { class: "label", id: "quiz-q" }, "Which Spanish word comes from"),
        el("p", { class: "latin-big", lang: "la" }, word.latin),
        el("p", { class: "gloss" }, `‘${word.gloss}’`)),
      el("div", { class: "options", role: "group", "aria-labelledby": "quiz-q" },
        options.map((opt) => el("button", {
          class: "option", lang: "es", "data-value": opt,
          onclick: (e) => answer(word, opt, e.currentTarget),
        }, opt))),
      el("div", { id: "quiz-feedback", "aria-live": "polite" }));
    body.querySelector(".option").focus({ preventScroll: true });
  }

  function answer(word, choice) {
    if (quiz.answered) return;
    quiz.answered = true;
    const { el, state, pairLine, colorOf } = window.LS;
    const right = choice === word.spanish;
    if (right) quiz.score++;

    for (const btn of document.querySelectorAll("#quiz-body .option")) {
      btn.disabled = true;
      if (btn.dataset.value === word.spanish) btn.classList.add("correct");
      else if (btn.dataset.value === choice) btn.classList.add("wrong");
    }
    updateMeta();

    const changeWord = word.changes.length > 1 ? "Sound changes involved" : "Sound change involved";
    const last = quiz.index === quiz.queue.length - 1;
    const next = el("button", { class: "btn", onclick: () => {
      quiz.index++;
      if (quiz.index < quiz.queue.length) renderQuestion(); else renderSummary();
    } }, last ? "See results" : "Next word →");

    $("#quiz-feedback").replaceChildren(el("div", { class: "feedback" },
      el("p", { class: `verdict ${right ? "good" : "bad"}` },
        right ? "Correct!" : `Not quite: you picked “${choice}”.`),
      pairLine(word, word.changes),
      el("p", { class: "label" }, `${changeWord}:`),
      el("ul", {}, word.changes.map((id) => {
        const c = state.byId[id];
        return el("li", { style: `--c:${colorOf(id)}` },
          el("strong", {}, `${c.name} (${c.rule})`), c.explanation);
      })),
      el("p", { class: "note" }, word.note),
      next));
    next.focus({ preventScroll: true });
    next.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderSummary() {
    const { el } = window.LS;
    updateMeta();
    const pct = quiz.score / quiz.queue.length;
    const msg = pct === 1 ? "¡Perfecto! Every sound change spotted."
      : pct >= 0.7 ? "¡Muy bien! You know your sound changes."
      : "Try Explore mode to review the changes, then play again.";
    $("#quiz-body").replaceChildren(el("div", { class: "summary" },
      el("p", { class: "label" }, "You scored"),
      el("p", { class: "big" }, `${quiz.score} / ${quiz.queue.length}`),
      el("p", {}, msg),
      el("button", { class: "btn", onclick: startRound }, "Play another round")));
    $("#quiz-body .btn").focus({ preventScroll: true });
  }

  window.Quiz = { ensureStarted: () => { if (!quiz.started) startRound(); } };

  // number keys 1–4 pick an option
  document.addEventListener("keydown", (e) => {
    if ($("#panel-quiz").hidden || quiz.answered || e.metaKey || e.ctrlKey || e.altKey) return;
    const n = Number(e.key);
    const opts = document.querySelectorAll("#quiz-body .option");
    if (n >= 1 && n <= opts.length) opts[n - 1].click();
  });
})();

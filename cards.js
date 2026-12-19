// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Flashcards for the most frequent words of the Vulgate (wordlist.json, made by tools/wordlist.js).
// All in the browser: progress is kept in localStorage ("verba-cards"), nothing is sent anywhere.
// Each word sits in a box 0 to 4. "Got it" moves it up a box and brings it back later (after
// 10 minutes, 1 day, 3 days, 1 week, 3 weeks); "Missed it" sends it to box 0 and back in a minute.
// Words are taught in order of frequency: a card comes when it is due, else the next new word.
// The scheduling (pick, grade) is plain functions, also run under Node for tests.
(function (root) {
  const MIN = 60e3, DAY = 864e5;
  const WAIT = [10 * MIN, DAY, 3 * DAY, 7 * DAY, 21 * DAY]; // how long a word rests after "Got it" at each box
  const LEARNED = 3; // a word in this box or above counts as learned

  // state: { w: { [index]: [box, due] } } (only words seen). The next card: the most overdue one, else the first new word.
  function pick(state, total, now) {
    let best = -1, bestDue = Infinity;
    for (const k in state.w) { const d = state.w[k][1]; if (d <= now && d < bestDue) { best = +k; bestDue = d; } }
    if (best >= 0) return { i: best, fresh: false };
    for (let i = 0; i < total; i++) if (!state.w[i]) return { i, fresh: true };
    return null;
  }
  function grade(state, i, ok, now) {
    const box = state.w[i] ? state.w[i][0] : 0;
    state.w[i] = ok ? [Math.min(box + 1, WAIT.length - 1), now + WAIT[Math.min(box, WAIT.length - 1)]] : [0, now + MIN];
    return state;
  }
  function stats(state, total, now) {
    let learned = 0, due = 0, seen = 0;
    for (const k in state.w) { seen++; if (state.w[k][0] >= LEARNED) learned++; if (state.w[k][1] <= now) due++; }
    return { learned, due, seen, fresh: total - seen };
  }
  const api = { pick, grade, stats, WAIT, LEARNED };
  if (typeof module !== "undefined") module.exports = api;
  root.VerbaCards = api;
  if (typeof document === "undefined") return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let list = null, ex = null, state = { w: {} }, cur = null, shown = false;
  try { const s = JSON.parse(localStorage.getItem("verba-cards") || "null"); if (s && s.w) state = s; } catch (e) {}
  const save = () => { try { localStorage.setItem("verba-cards", JSON.stringify(state)); } catch (e) {} };

  const forms = (x) => x.f.map((f) => (/^[A-Z]/.test(x.h) ? f.charAt(0).toUpperCase() + f.slice(1) : f)).join(", ");
  function draw() {
    const box = $("cardBox"), now = Date.now(), st = stats(state, list.length, now);
    $("cardStats").textContent = `${st.learned} of ${list.length} words learned · ${st.due} to review`;
    cur = pick(state, list.length, now);
    if (!cur) {
      const next = Math.min(...Object.values(state.w).map((v) => v[1]));
      const mins = Math.max(1, Math.round((next - now) / MIN));
      box.innerHTML = `<div class="card"><p class="cardq">All caught up.</p><p class="note">The next word is ready in ${mins < 90 ? mins + " minutes" : Math.round(mins / 60) + " hours"}.</p></div>`;
      return;
    }
    const x = list[cur.i];
    box.innerHTML = `<div class="card">
      <p class="cardn">${cur.fresh ? "New word" : "Review"} · No. ${cur.i + 1} of ${list.length}</p>
      <p class="cardq" lang="la">${esc(x.h)}</p>
      ${shown
        ? `<p class="carda">${esc(x.g)}</p><p class="note"><i>${esc(x.p)}</i> · seen ${x.n.toLocaleString("en")} times in the Vulgate<br>as in: <span lang="la">${esc(forms(x))}</span></p>${ex && ex[x.h] ? `<p class="note" lang="la">${esc(ex[x.h].t)} <span lang="en">(${esc(ex[x.h].r)})</span></p>` : ""}
           <div class="cardbtns"><button type="button" id="cardNo">Missed it</button><button type="button" id="cardYes">Got it</button></div>`
        : `<div class="cardbtns"><button type="button" id="cardShow">Show the meaning</button></div>`}
    </div>`;
    const b = $(shown ? "cardYes" : "cardShow");
    if (b) b.focus({ preventScroll: true });
  }
  function drawList() {
    $("cardList").innerHTML = `<table><thead><tr><th>#</th><th>Word</th><th>Meaning</th></tr></thead><tbody>${list.map((x, i) => `<tr><td>${i + 1}</td><td lang="la">${esc(x.h)}</td><td>${esc(x.g)}</td></tr>`).join("")}</tbody></table>`;
  }
  async function render() {
    if (!list) {
      $("cardBox").innerHTML = `<p class="note">Loading the word list…</p>`;
      try {
        const r = await fetch("wordlist.json");
        if (!r.ok) throw new Error("HTTP " + r.status);
        list = await r.json();
        try { const e = await fetch("examples.json"); if (e.ok) ex = await e.json(); } catch (e) {}
      } catch (e) { $("cardBox").innerHTML = `<p class="note">The word list could not be loaded. Check your connection and try again.</p>`; return; }
      drawList();
    }
    shown = false;
    draw();
  }
  function answer(ok) {
    if (!cur) return;
    grade(state, cur.i, ok, Date.now());
    save();
    shown = false;
    draw();
  }
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest && ev.target.closest("#cardShow, #cardYes, #cardNo, #cardReset");
    if (!t) return;
    if (t.id === "cardShow") { shown = true; draw(); }
    else if (t.id === "cardYes") answer(true);
    else if (t.id === "cardNo") answer(false);
    else if (t.id === "cardReset" && confirm("Forget your progress on the word list and start again?")) { state = { w: {} }; save(); render(); }
  });
  document.addEventListener("keydown", (ev) => {
    if ($("vCards").hidden || ev.metaKey || ev.ctrlKey || ev.altKey || /INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) return;
    if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); if (!shown) { shown = true; draw(); } }
  });
  root.VerbaCardsView = render;
})(typeof window !== "undefined" ? window : globalThis);

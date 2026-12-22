// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Flashcards for the most frequent words of the Vulgate (wordlist.json, made by tools/wordlist.js).
// All in the browser: progress is kept in localStorage ("verba-cards"), nothing is sent anywhere.
// Each word sits in a box 0 to 4. "Got it" moves it up a box and brings it back later (after
// 10 minutes, 1 day, 3 days, 1 week, 3 weeks); "Missed it" sends it to box 0 and back in a minute.
// Words are taught in order of frequency: a card comes when it is due, else the next new word.
// Words saved from the popup while reading ("verba-saved") join the deck and come before the list's next new
// word, each with the verse it was met in. One that is on the list too is the same card.
// The scheduling (pick, grade) is plain functions, also run under Node for tests.
(function (root) {
  const MIN = 60e3, DAY = 864e5;
  const WAIT = [10 * MIN, DAY, 3 * DAY, 7 * DAY, 21 * DAY]; // how long a word rests after "Got it" at each box
  const LEARNED = 3; // a word in this box or above counts as learned

  // state: { w: { [key]: [box, due] } } (only words seen); a key is a word's index on the list, or "s:" and the
  // headword for a saved word that isn't on it. saved: the saved words' keys, oldest first.
  // The next card: the most overdue one, else the first new saved word, else the list's first new word.
  function pick(state, total, now, saved = []) {
    let best = null, bestDue = Infinity;
    for (const k in state.w) { const d = state.w[k][1]; if (d <= now && d < bestDue) { best = k; bestDue = d; } }
    if (best != null) return { i: /^\d+$/.test(best) ? +best : best, fresh: false };
    for (const k of saved) if (!state.w[k]) return { i: k, fresh: true };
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
  // a dictionary meaning cut to a card: the first three senses, without brackets and parentheses
  function shorten(mean) {
    const parts = String(mean).replace(/\[[^\]]*\]/g, "").replace(/\([^)]*\)/g, "").replace(/\s+([,;])/g, "$1").split(";").map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean);
    let out = "";
    for (const p of parts.slice(0, 3)) { if (out && (out + "; " + p).length > 70) break; out += (out ? "; " : "") + p; }
    return out || String(mean);
  }
  const api = { pick, grade, stats, shorten, WAIT, LEARNED };
  if (typeof module !== "undefined") module.exports = api;
  root.VerbaCards = api;
  if (typeof document === "undefined") return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let list = null, ex = null, state = { w: {} }, cur = null, shown = false;
  try { const s = JSON.parse(localStorage.getItem("verba-cards") || "null"); if (s && s.w) state = s; } catch (e) {}
  // [{ h: headword, p: part of speech, g: meaning, c: the text it was met in, a, b: the word's place there, r: where, u: its address }]
  let saved = [];
  try { const s = JSON.parse(localStorage.getItem("verba-saved") || "null"); if (Array.isArray(s)) saved = s.filter((x) => x && x.h && x.g); } catch (e) {}
  const keep = () => { try { localStorage.setItem("verba-saved", JSON.stringify(saved)); } catch (e) {} };
  const keyOf = (h) => { const i = list ? list.findIndex((x) => x.h === h) : -1; return i >= 0 ? i : "s:" + h; };
  api.isSaved = (h) => saved.some((x) => x.h === h);
  api.save = (x) => { if (!api.isSaved(x.h)) { saved.push(x); keep(); } };
  api.unsave = (h) => { saved = saved.filter((x) => x.h !== h); delete state.w["s:" + h]; keep(); save(); };
  const save = () => { try { localStorage.setItem("verba-cards", JSON.stringify(state)); } catch (e) {} };

  const forms = (x) => x.f.map((f) => (/^[A-Z]/.test(x.h) ? f.charAt(0).toUpperCase() + f.slice(1) : f)).join(", ");
  function draw() {
    const keys = saved.map((x) => keyOf(x.h)), total = list.length + keys.filter((k) => typeof k === "string").length;
    const box = $("cardBox"), now = Date.now(), st = stats(state, total, now);
    $("cardStats").textContent = `${st.learned} of ${total} words learned · ${st.due} to review${saved.length ? ` · ${saved.length} saved while reading` : ""}`;
    cur = pick(state, list.length, now, keys);
    if (!cur) {
      const next = Math.min(...Object.values(state.w).map((v) => v[1]));
      const mins = Math.max(1, Math.round((next - now) / MIN));
      box.innerHTML = `<div class="card"><p class="cardq">All caught up.</p><p class="note">The next word is ready in ${mins < 90 ? mins + " minutes" : Math.round(mins / 60) + " hours"}.</p></div>`;
      return;
    }
    const x = typeof cur.i === "number" ? list[cur.i] : null, sv = saved.find((s) => keyOf(s.h) === cur.i), w = x || sv;
    const where = sv && sv.c ? `<p class="note"><span lang="la">${esc(sv.c.slice(0, sv.a))}<b>${esc(sv.c.slice(sv.a, sv.b))}</b>${esc(sv.c.slice(sv.b))}</span> (${sv.u ? `<a href="${esc(sv.u)}">${esc(sv.r)}</a>` : esc(sv.r)})</p>` : "";
    box.innerHTML = `<div class="card">
      <p class="cardn">${cur.fresh ? "New word" : "Review"} · ${sv ? "saved while reading" : `No. ${cur.i + 1} of ${list.length}`}</p>
      <p class="cardq" lang="la">${esc(w.h)}</p>
      ${shown
        ? `<p class="carda">${esc(w.g)}</p><p class="note"><i>${esc(w.p)}</i>${x ? ` · seen ${x.n.toLocaleString("en")} times in the Vulgate<br>as in: <span lang="la">${esc(forms(x))}</span>` : ""}</p>${where}${!where && x && ex && ex[x.h] ? `<p class="note" lang="la">${esc(ex[x.h].t)} <span lang="en">(${esc(ex[x.h].r)})</span></p>` : ""}
           <div class="cardbtns"><button type="button" id="cardNo">Missed it</button><button type="button" id="cardYes">Got it</button></div>`
        : `<div class="cardbtns"><button type="button" id="cardShow">Show the meaning</button></div>`}
    </div>`;
    const b = $(shown ? "cardYes" : "cardShow");
    if (b) b.focus({ preventScroll: true });
  }
  function drawSaved() {
    $("cardSaved").innerHTML = saved.length
      ? `<table><thead><tr><th>Word</th><th>Meaning</th><th>Met in</th><th><span class="sr">Remove</span></th></tr></thead><tbody>${saved.map((x) => `<tr><td lang="la">${esc(x.h)}</td><td>${esc(x.g)}</td><td>${x.u ? `<a href="${esc(x.u)}">${esc(x.r)}</a>` : esc(x.r)}</td><td><button type="button" class="more" data-unsave="${esc(x.h)}" aria-label="Remove ${esc(x.h.split(",")[0])}">Remove</button></td></tr>`).join("")}</tbody></table>`
      : `<p class="note">None yet. While reading, tap a word, then “☆ Save” in its popup.</p>`;
    $("cardSavedN").textContent = saved.length ? `\u00a0(${saved.length})` : "";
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
    drawSaved();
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
    const un = ev.target.closest && ev.target.closest("[data-unsave]");
    if (un) { api.unsave(un.dataset.unsave); render(); $("cardSavedBox").querySelector("summary").focus(); return; }
    const t = ev.target.closest && ev.target.closest("#cardShow, #cardYes, #cardNo, #cardReset");
    if (!t) return;
    if (t.id === "cardShow") { shown = true; draw(); }
    else if (t.id === "cardYes") answer(true);
    else if (t.id === "cardNo") answer(false);
    else if (t.id === "cardReset" && confirm("Forget your progress on the flashcards and start again? Your saved words stay.")) { state = { w: {} }; save(); render(); }
  });
  document.addEventListener("keydown", (ev) => {
    if ($("vCards").hidden || ev.metaKey || ev.ctrlKey || ev.altKey || /INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) return;
    if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); if (!shown) { shown = true; draw(); } }
  });
  root.VerbaCardsView = render;
})(typeof window !== "undefined" ? window : globalThis);

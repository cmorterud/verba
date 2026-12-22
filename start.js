// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// "Start here": a path of Bible chapters from the easiest Latin to the hardest (readpath.json, made by
// tools/readpath.js, which explains how a chapter is measured), and the line under a chapter on the path
// that leads to the next one. The chapters a reader has read are kept in localStorage ("verba-path");
// nothing is sent anywhere. The first functions are plain, also run under Node by tests/readpath.test.js.
(function (root) {
  const S = root.VerbaSite || require("./site.js");
  const esc = S.esc;
  const ABOUT = [
    ["The easiest", "Short sentences, and the most common words again and again."],
    ["Easy", "Still short sentences, with more new words."],
    ["In between", "Longer stories and speeches."],
    ["Harder", "Longer sentences, and the arguments in Paul’s letters."],
    ["The hardest here", "Long sentences and rarer words."],
  ];
  const chapters = (path) => path.steps.flat();
  // the first chapter not read yet, after `from` if given (then round to the start); null once all are read
  function next(path, read, from) {
    const keys = chapters(path).map((x) => x[0]), i = keys.indexOf(from) + 1;
    return keys.slice(i).concat(keys.slice(0, i)).find((k) => !read.has(k)) || null;
  }
  // where a chapter is on the path: { step, i, of } from 1, or null
  function place(path, key) {
    for (let s = 0; s < path.steps.length; s++) {
      const i = path.steps[s].findIndex((x) => x[0] === key);
      if (i >= 0) return { step: s + 1, i: i + 1, of: path.steps[s].length };
    }
    return null;
  }
  // of every 10 words in a step, how many are on the Word list
  const inTen = (step) => Math.round(step.reduce((a, x) => a + x[2] * x[3], 0) / step.reduce((a, x) => a + x[2], 0) / 10);
  const api = { next, place, inTen, ABOUT };
  if (typeof module !== "undefined") module.exports = api;
  root.VerbaStart = api;
  if (typeof document === "undefined") return;

  const $ = (id) => document.getElementById(id);
  let read = new Set(), path = null, books = null, loading = null;
  try { const s = JSON.parse(localStorage.getItem("verba-path") || "null"); if (Array.isArray(s)) read = new Set(s); } catch (e) {}
  const save = () => { try { localStorage.setItem("verba-path", JSON.stringify([...read])); } catch (e) {} };
  const getJSON = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); };
  const load = () => loading || (loading = Promise.all([getJSON("readpath.json"), getJSON("bible/books.json")]).then(([p, b]) => { path = p; books = new Map(b.map((x) => [x.id, x])); }, (e) => { loading = null; throw e; }));
  const nameOf = (key) => { const [b, c] = key.split("-"); return S.chapterTitle(books.get(b), +c); };
  const href = (key) => S.routeURL("bible-" + key);

  // the count and the button, which change as chapters are ticked
  function drawNext() {
    const total = chapters(path).length, done = chapters(path).filter((x) => read.has(x[0])).length, to = next(path, read);
    $("startNext").innerHTML = (to
      ? `<a class="startgo" href="${href(to)}">${done ? "Go on with" : "Start with"} ${esc(nameOf(to))}</a>`
      : `<b>You have read the whole path.</b>`) + `<span class="note">${done} of ${total} read</span>`;
    path.steps.forEach((st, i) => { $("startN" + (i + 1)).textContent = `${st.filter((x) => read.has(x[0])).length} of ${st.length} read`; });
  }
  async function render() {
    try { await load(); } catch (e) { $("startSteps").innerHTML = `<p class="note">The reading path could not be loaded. Check your connection and try again.</p>`; return; }
    const to = next(path, read), open = to ? place(path, to).step : 1;
    $("startSteps").innerHTML = path.steps.map((st, i) => `<details class="sstep"${i + 1 === open ? " open" : ""}>
      <summary><b>Step ${i + 1}: ${ABOUT[i][0]}</b><span class="note" id="startN${i + 1}"></span></summary>
      <p class="note">${ABOUT[i][1]} About ${inTen(st)} in 10 words are on the Word list.</p>
      <ol>${st.map(([key, about, words]) => `<li><label><input type="checkbox" data-read="${key}"${read.has(key) ? " checked" : ""} aria-label="I have read ${esc(nameOf(key))}"></label><div><a href="${href(key)}">${esc(nameOf(key))}</a> <span class="note">${words} words</span><br>${esc(about)}</div></li>`).join("")}</ol>
    </details>`).join("");
    drawNext();
  }
  // the whole ranking, drawn when it is first opened, in five equal parts
  function drawAll() {
    if (!path || $("startAll").dataset.done) return;
    $("startAll").dataset.done = "1";
    const part = Math.ceil(path.all.length / 5), links = (keys) => `<p class="slinks">${keys.map((k) => `<a href="${href(k)}">${esc(nameOf(k))}</a>`).join(" ")}</p>`;
    $("startAll").innerHTML = ["Easiest", "Easy", "In between", "Harder", "Hardest"].map((t, i) => `<h3>${t}</h3>` + links(path.all.slice(i * part, (i + 1) * part))).join("")
      + `<h3>Not ranked</h3><p class="note">These chapters are mostly lists of names.</p>` + links(path.names);
  }
  // under a chapter that is on the path: where it is, and on to the next
  api.foot = async (key) => {
    const box = $("rPath");
    box.hidden = true;
    try { await load(); } catch (e) { return; }
    const at = place(path, key);
    if (!at || $("rText").dataset.ch !== key) return; // (moved on meanwhile)
    const to = next(path, new Set([...read, key]), key);
    box.innerHTML = `<span class="note"><a href="${S.routeURL("start")}" data-view="start">Start here</a>, step ${at.step}: chapter ${at.i} of ${at.of}</span>`
      + (to ? `<a class="startgo" data-done="${key}" href="${href(to)}">Done. Next: ${esc(nameOf(to))}</a>`
        : `<a class="startgo" data-done="${key}" data-view="start" href="${S.routeURL("start")}">Done. That was the last one</a>`);
    box.hidden = false;
  };
  // (in the capture phase, so the chapter counts as read before the app draws what the link leads to)
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest && ev.target.closest("[data-done]");
    if (a) { read.add(a.dataset.done); save(); }
  }, true);
  document.addEventListener("change", (ev) => {
    const k = ev.target.dataset && ev.target.dataset.read;
    if (!k) return;
    if (ev.target.checked) read.add(k); else read.delete(k);
    save();
    drawNext();
  });
  $("startAllBox").addEventListener("toggle", () => { if ($("startAllBox").open) drawAll(); });
  root.VerbaStartView = render;
})(typeof window !== "undefined" ? window : globalThis);

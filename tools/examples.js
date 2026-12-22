// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Example sentences for the most frequent words (examples.json: headword -> a short Vulgate verse
// that shows the first meaning in use). Two steps, so a reviewer can sit between them:
//   node tools/examples.js candidates [out.json]   a few short verses per headword of wordlist.json
//   node tools/examples.js apply picks.json        picks.json: { "<headword>": { c: <candidate no.> } } (the reviewed picks are in tools/examples-review.json, key "final")
// Candidates are verses where a form of the headword is read, alone, as that headword (the
// reading the popup shows first), so the review only has to say whether the verse's sense is the
// one the card teaches.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const T = require(path.join(ROOT, "tests", "lib", "texts.js"));
const WL = require("./wordlist.js");
const Engine = require(path.join(ROOT, "engine.js"));

const MIN = 28, MAX = 120, PER = 4;
const clean = (t) => t.replace(/[\[\]]/g, "").replace(/\s*\/\s*/g, " ").replace(/\s+/g, " ").trim();

function candidates() {
  const list = JSON.parse(fs.readFileSync(path.join(ROOT, "wordlist.json"), "utf8"));
  const want = new Map(list.map((x) => [x.h, x]));
  const byHead = new Map(), formHead = new Map();
  const heads = (w) => { const n = Engine.norm(w); if (!formHead.has(n)) { const h = WL.headOf(w); formHead.set(n, h ? h.text : null); } return formHead.get(n); };
  for (const b of T.load("bible").books) for (const p of b.paras) {
    const t = clean(p.t);
    if (t.length < MIN || t.length > MAX) continue;
    const seen = new Set();
    const ws = T.words(p.t);
    // how much of the verse a learner of the word list already knows, and whether it is a whole sentence
    const known = ws.filter((w) => want.has(heads(w))).length / ws.length;
    const whole = /^\p{Lu}/u.test(t) && /[.?!]$/.test(t);
    for (const w of ws) {
      const h = heads(w);
      if (!h || !want.has(h) || seen.has(h)) continue;
      seen.add(h);
      if (!byHead.has(h)) byHead.set(h, []);
      byHead.get(h).push({ ref: `${b.entry.code} ${p.k}`, t, w, s: known + (whole ? 1 : 0) + (ws.length >= 4 ? 0.5 : 0) });
    }
  }
  const out = {};
  for (const x of list) {
    const all = byHead.get(x.h) || [];
    // one verse per book, so the picks vary: whole sentences made of known words first
    const seenBook = new Set(), pick = [];
    for (const c of all.slice().sort((a, b) => b.s - a.s || a.t.length - b.t.length)) {
      const bk = c.ref.split(" ")[0];
      if (seenBook.has(bk)) continue;
      seenBook.add(bk); pick.push({ ref: c.ref, t: c.t, w: c.w });
      if (pick.length === PER) break;
    }
    out[x.h] = { g: x.g, p: x.p, c: pick };
  }
  return out;
}

// What is wrong with examples.json since the text or the word list changed: [message]
function outdated(list) {
  const verses = new Map(), heads = new Set(list.map((x) => x.h)), bad = [];
  for (const b of T.load("bible").books) for (const p of b.paras) verses.set(`${b.entry.code} ${p.k}`, clean(p.t));
  for (const [h, x] of Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, "examples.json"), "utf8")))) {
    if (!heads.has(h)) bad.push(`"${h}" is not in wordlist.json`);
    if (verses.get(x.r) !== x.t) bad.push(`"${h}": ${x.r} now reads "${verses.get(x.r)}", not "${x.t}"`);
    else if (!T.words(x.t).includes(x.w)) bad.push(`"${h}": no word ${x.w} in ${x.r}`);
  }
  return bad;
}

function apply(picksFile) {
  const picks = JSON.parse(fs.readFileSync(picksFile, "utf8"));
  const cand = candidates();
  const out = {};
  for (const [h, pk] of Object.entries(picks)) {
    if (!pk || !pk.c) continue;
    const c = cand[h] && cand[h].c[pk.c - 1];
    if (c) out[h] = { r: c.ref, t: c.t, w: c.w };
  }
  fs.writeFileSync(path.join(ROOT, "examples.json"), JSON.stringify(out));
  console.log(`examples.json: ${Object.keys(out).length} headwords`);
}

if (require.main === module) {
  const [cmd, file] = process.argv.slice(2);
  if (cmd === "candidates") {
    const c = candidates();
    const s = JSON.stringify(c);
    if (file) fs.writeFileSync(file, s);
    const none = Object.entries(c).filter(([, v]) => !v.c.length).map(([h]) => h);
    console.log(`${Object.keys(c).length} headwords, ${none.length} without a candidate: ${none.join(" | ")}`);
  } else if (cmd === "apply" && file) apply(file);
  else console.log("usage: node tools/examples.js candidates [out.json] | apply picks.json");
}
module.exports = { candidates, outdated };

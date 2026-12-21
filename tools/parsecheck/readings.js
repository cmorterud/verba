#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Measures the popup's first reading of Vulgate words against the hand-made PROIEL treebank of the New Testament:
// the dictionary's order alone, and with the parse's part of speech and case (casectx.js rescore). MEASURING ONLY:
// the treebank is read from a clone outside the repository, only to count right and wrong.
//   git clone --depth 1 https://github.com/UniversalDependencies/UD_Latin-PROIEL /tmp/proiel
//   node tools/parsecheck/readings.js /tmp/proiel [--split test|train|dev|all] [--show 20]
// "word": the right dictionary word comes first; "form": its translation and grammar are right too; "offers two":
// the popup heads with "X or Y" (app.js couldBe).
"use strict";
const path = require("path");
const L = require("./lib.js"), P = require("./proiel.js"), U = require("../tags/ud.js"), H = require("../breakdown/harness.js");
const CC = require(path.join(H.ROOT, "casectx.js")), LK = require(path.join(H.ROOT, "lookup.js")), EN = require(path.join(H.ROOT, "english.js"));
const en = H.en;
LK.setEngine(en);
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const split = opt("--split", "all"), show = +opt("--show", 0);

const gold = new Map();
for (const s of P.readTreebank(a[0])) if (split === "all" || s.split === split)
  for (const t of s.toks) if (t.ref) { if (!gold.has(t.ref)) gold.set(t.ref, []); gold.get(t.ref).push(t); }
const parses = L.loadParses(null);
const feats = (f) => Object.fromEntries((f && f !== "_" ? f.split("|") : []).map((kv) => kv.split("=")));
const lex = (r) => (r.u ? r.u.orig : en.dictionaryForm(r.e).text);
const reads = (r) => { const d = EN.describe(r, en); return [lex(r), d.english, d.tags.map((t) => t.label).join(", ")].join(" | "); };
const close = (res) => { const g = LK.groupResults(res); return g.filter((x) => x.best >= g[0].best - 22); };
const first = (res) => LK.groupResults(res)[0].items.slice().sort((x, y) => y.score - x.score)[0];

let n = 0;
const tot = { dictionary: { word: 0, form: 0, two: 0 }, sentence: { word: 0, form: 0, two: 0 } }, wrong = new Map();
for (const [key, g0] of gold) {
  const vw = L.verseWords(key);
  if (!vw || !parses[key]) continue;
  const { words } = vw, rds = words.map(L.allReadings), picks = [];
  for (const p of parses[key]) {
    const [lo, hi] = p.w;
    if (words.length < hi + 1 || p.t.length !== hi - lo + 1) continue;
    const ws = words.slice(lo, hi + 1), rs = rds.slice(lo, hi + 1), wants = CC.resolveParse(p.t, ws, rs);
    p.t.forEach((t, k) => { picks[lo + k] = CC.rescore(en.analyze(ws[k]), t[2], CC.prepWant(p.t, ws, rs, wants, k) || wants[k]); });
  }
  for (const [i, j] of P.align(words, g0.map((t) => t.form))) {
    const g = g0[j], res = en.analyze(words[i]);
    if (g.upos === "PROPN" || !res.length) continue;
    const { fits } = U.bestFits(en, res, { form: g.form, lemma: g.lemma, upos: g.upos, feats: feats(g.feats) });
    if (!fits.length) continue;
    n++;
    const okForm = new Set(fits.map(reads)), okWord = new Set(fits.map(lex));
    for (const [way, rs] of [["dictionary", res], ["sentence", picks[i] || res]]) {
      const f = first(rs), t = tot[way];
      if (okWord.has(lex(f))) t.word++;
      if (okForm.has(reads(f))) t.form++;
      else if (way === "sentence" && show) { const k = `${words[i].toLowerCase()}: ${reads(f)}  (should be ${reads(fits[0])})`; wrong.set(k, (wrong.get(k) || 0) + 1); }
      if (close(rs).length > 1) t.two++;
    }
  }
}
const pc = (x) => (100 * x / n).toFixed(1) + "%";
console.log(`${split}: ${n} words with a reading that fits the treebank`);
for (const [w, t] of Object.entries(tot)) console.log(`  ${w.padEnd(11)} word right ${pc(t.word)} | word and form right ${pc(t.form)} | offers two ${pc(t.two)}`);
for (const [k, c] of [...wrong].sort((x, y) => y[1] - x[1]).slice(0, show)) console.log(`  ${c} ${k}`);

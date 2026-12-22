#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Measures the tagger on the New Testament against the hand-made PROIEL treebank, side by side with the
// dictionary's own order (what a popup shows in a text with no tags and no parse). MEASURING ONLY: the treebank
// (CC BY-NC-SA) is read from a clone outside the repository; nothing is trained on it or copied from it.
//   git clone --depth 1 https://github.com/UniversalDependencies/UD_Latin-PROIEL /tmp/proiel
//   node tools/tags/tagger.js tag model.json.gz bible /tmp/nt.jsonl --books mt,mc,...
//   node tools/tags/measure_nt.js /tmp/proiel /tmp/nt.jsonl [--split test|dev|train|all] [--show 30]
// The words counted and what counts as right are those of tools/parsecheck/readings.js.
// "tagger": its choice for every word; "shipped": only the tags careful.js would write (--show lists its misses).
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../parsecheck/proiel.js"), Lib = require("../parsecheck/lib.js"), U = require("./ud.js"), H = require("../breakdown/harness.js");
const LK = require(path.join(H.ROOT, "lookup.js")), EN = require(path.join(H.ROOT, "english.js")), Tags = require(path.join(H.ROOT, "tags.js"));
const { careful } = require("./careful.js");
const en = H.en;
LK.setEngine(en);

const lex = (r) => (r.u ? r.u.orig : en.dictionaryForm(r.e).text);
const reads = (r) => { const d = EN.describe(r, en); return [lex(r), d.english, d.tags.map((t) => t.label).join(", ")].join(" | "); };
const best = (g) => g.items.slice().sort((x, y) => y.score - x.score)[0];
// what the popup heads with: its first reading, or the first of each word it offers ("X or Y", popup.js couldBe)
function heads(res) {
  const g = LK.groupResults(res), out = [], seen = new Set();
  for (const x of g.filter((y) => y.best >= g[0].best - 22)) { const r = best(x), e = EN.describe(r, en).english; if (!seen.has(e)) { seen.add(e); out.push(r); } }
  return out.slice(0, 4);
}

// [{ w, at: "book key i", split, right: Set of readings right here, words: Set of their dictionary words }]
function goldWords(dir, split) {
  const by = new Map();
  for (const s of P.readTreebank(dir)) if (split === "all" || s.split === split) for (const t of s.toks) if (t.ref) { if (!by.has(t.ref)) by.set(t.ref, []); by.get(t.ref).push(t); }
  const feats = (f) => Object.fromEntries((f && f !== "_" ? f.split("|") : []).map((kv) => kv.split("=")));
  const out = [];
  for (const [key, g0] of by) {
    const vw = Lib.verseWords(key);
    if (!vw) continue;
    for (const [i, j] of P.align(vw.words, g0.map((t) => t.form))) {
      const g = g0[j], w = vw.words[i], res = en.analyze(w);
      if (g.upos === "PROPN" || !res.length) continue;
      const { fits } = U.bestFits(en, res, { form: g.form, lemma: g.lemma, upos: g.upos, feats: feats(g.feats) });
      if (fits.length) out.push({ w, at: `${key} ${i}`, res, right: new Set(fits.map(reads)), words: new Set(fits.map(lex)), fit: fits[0] });
    }
  }
  return out;
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const split = opt("--split", "all"), show = +opt("--show", 0);
  const tags = new Map();
  for (const l of fs.readFileSync(a[1], "utf8").trim().split("\n")) { const g = JSON.parse(l); tags.set(`${g.book} ${g.k} ${g.i}`, g); }
  const gold = goldWords(a[0], split), n = gold.length, pc = (x) => (100 * x / n).toFixed(1).padStart(5) + "%";
  const memo = new Map(), wrong = new Map();
  const headsOf = (g, sig) => {
    const k = g.w + "\t" + (sig || "");
    if (!memo.has(k)) memo.set(k, heads(sig ? Tags.apply(en, en.analyze(g.w), sig) : g.res).map((r) => ({ r, s: reads(r), l: lex(r) })));
    return memo.get(k);
  };
  const row = (name, pick) => {
    let word = 0, form = 0, two = 0, shown = 0, better = 0, worse = 0;
    for (const g of gold) {
      const sig = pick(g), h = headsOf(g, sig), was = g.right.has(headsOf(g, null)[0].s), ok = g.right.has(h[0].s);
      if (g.words.has(h[0].l)) word++;
      if (ok) form++;
      if (ok && !was) better++;
      if (was && !ok) worse++;
      if (h.length > 1) two++;
      if (h.some((x) => g.right.has(x.s))) shown++;
      if (!ok && sig && show && name === "shipped") { const k = `${was ? "LOST " : ""}${g.w.toLowerCase()}: ${h[0].s}  (should be ${reads(g.fit)})`; wrong.set(k, (wrong.get(k) || 0) + 1); }
    }
    console.log(`  ${name.padEnd(16)} word ${pc(word)} | word and form ${pc(form)} | right one shown ${pc(shown)} | offers two ${pc(two)} | fixed ${better}, broken ${worse}`);
  };
  console.log(`${split}: ${n} words with a reading that fits the treebank`);
  row("dictionary", () => null);
  row("tagger", (g) => { const t = tags.get(g.at); return t ? t.sig : null; });
  row("shipped", (g) => { const t = tags.get(g.at); return t ? careful(en, en.analyze(g.w), t) : null; });
  for (const [k, c] of [...wrong].sort((x, y) => y[1] - x[1]).slice(0, show)) console.log(`${String(c).padStart(5)} ${k}`);
}
module.exports = { goldWords, heads };

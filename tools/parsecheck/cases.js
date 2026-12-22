#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Measures the case marks (marks.js) against the hand-made case labels of the PROIEL treebank of the Vulgate New
// Testament. MEASURING ONLY: the treebank is read from a clone outside the repository, only to count right and wrong.
//   git clone --depth 1 https://github.com/UniversalDependencies/UD_Latin-PROIEL /tmp/proiel
//   node tools/parsecheck/cases.js /tmp/proiel [--split test|train|dev|all] [--show 20]
// --tags words.jsonl: also the tagger's choices (tools/tags/tagger.js) that careful.js would write, over the rules:
// what a text with tags and no parse shows.
// For each word the treebank gives a case, four ways of marking are compared: the dictionary alone (with the
// preposition rule), the model's parse (casectx.js resolveParse), the verb/subject/object rules (resolveAuto), and
// what the page shows (sentence.js: the parse where there is one, else the rules). Per way: how many words show ONE case (and
// how often it is the right one), how many stay striped (and how often the right case is among the stripes).
"use strict";
const path = require("path");
const L = require("./lib.js"), P = require("./proiel.js");
const H = require("../breakdown/harness.js");
const SN = require(path.join(H.ROOT, "sentence.js")), M = require(path.join(H.ROOT, "marks.js")), CC = require(path.join(H.ROOT, "casectx.js")), B = L.B, E = require(path.join(H.ROOT, "english.js"));
M.setEngine(H.en);
const CASE = { Nom: "NOM", Gen: "GEN", Dat: "DAT", Acc: "ACC", Abl: "ABL", Voc: "VOC", Loc: "LOC" };
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const dir = a[0], split = opt("--split", "all"), show = +opt("--show", 0), only = opt("--way", null);
const tb = P.readTreebank(dir).filter((s) => split === "all" || s.split === split);
const gold = new Map();
for (const s of tb) for (const t of s.toks) if (t.ref) { if (!gold.has(t.ref)) gold.set(t.ref, []); gold.get(t.ref).push(t); }
const parses = L.loadParses(null);
const WAYS = ["dictionary", "parse", "rules", "page"];
const tags = new Map(), { careful } = require("../tags/careful.js");
if (opt("--tags", null)) {
  WAYS.push("tags");
  for (const l of require("fs").readFileSync(opt("--tags"), "utf8").trim().split("\n")) { const g = JSON.parse(l), t = careful(H.en, H.en.analyze(g.w), g); if (t) tags.set(`${g.book} ${g.k} ${g.i}`, t); }
}
const tot = Object.fromEntries(WAYS.map((w) => [w, { words: 0, one: 0, oneOk: 0, many: 0, manyOk: 0, none: 0, cases: 0, nw: 0, nwOk: 0, lost: 0 }]));
const shown = [];
for (const [key, g0] of gold) {
  const vw = L.verseWords(key);
  if (!vw || !parses[key]) continue;
  const { words, punct } = vw;
  const map = P.align(words, g0.map((t) => t.form));
  const rds = words.map(L.allReadings);
  const nb = (i) => { const x = [i + 1 < words.length && !punct[i] ? words[i + 1] : "", i > 0 && !punct[i - 1] ? words[i - 1] : ""]; x.before = i > 1 && !punct[i - 1] && !punct[i - 2] ? words[i - 2] : ""; return x; };
  // parse wants
  const fromParse = [];
  for (const p of parses[key]) {
    if (words.length < p.w[1] + 1 || p.t.length !== p.w[1] - p.w[0] + 1) continue;
    const ws = words.slice(p.w[0], p.w[1] + 1);
    CC.resolveParse(p.t, ws, rds.slice(p.w[0], p.w[1] + 1)).forEach((x, k) => { fromParse[p.w[0] + k] = x; });
  }
  const fromAuto = [];
  const tagged = rds;
  for (let i = 0; i < words.length;) {
    const [lo, hi] = B.sentenceSpan(punct, i);
    CC.resolveAuto(B.auto(words, tagged, punct, lo, hi), words, rds, fromAuto);
    i = hi + 1;
  }
  const page = SN.read(H.en, { words, punct, pieces: parses[key] });
  const wants = { dictionary: () => null, parse: (i) => fromParse[i] || null, rules: (i) => fromAuto[i] || null, page: (i) => fromParse[i] || fromAuto[i] || null, tags: (i) => fromAuto[i] || null };
  for (const [i, j] of map) {
    const f = /Case=(\w+)/.exec(g0[j].feats || "");
    const gc = f && CASE[f[1]];
    if (!gc || g0[j].upos === "PROPN") continue;
    let d0 = null;
    for (const w of WAYS) {
      let d;
      if (w === "page") d = page.mark(i);
      else try { d = M.describe(words[i], H.en, { nb: nb(i), want: wants[w](i), tag: w === "tags" ? tags.get(`${key} ${i}`) || null : null }); } catch (e) { d = null; }
      if (w === "dictionary") d0 = d;
      if (!d || !d.cases.length) continue;
      const t = tot[w];
      // words the dictionary alone left striped and this way settled to one case, and those it narrowed wrongly
      if (d0 && d0.cases.length > 1 && d.cases.length === 1) { t.nw++; if (d.cases[0] === gc) t.nwOk++; else if (only === w && shown.length < show) shown.push(`${key} ${words[i]}: ${d.cases[0]} (gold ${gc}) was ${d0.cases.join("/")} | ${words.slice(Math.max(0, i - 4), i + 4).join(" ")}`); }
      if (d0 && d0.cases.includes(gc) && !d.cases.includes(gc)) t.lost++;
      t.words++; t.cases += d.cases.length;
      if (d.cases.length === 1) { t.one++; if (d.cases[0] === gc) t.oneOk++; }
      else { t.many++; if (d.cases.includes(gc)) t.manyOk++; }
    }
  }
}
const pc = (x, n) => (n ? (100 * x / n).toFixed(1) : "-").padStart(5) + "%";
console.log(`Case marks against the treebank (${split}); words with a case in both:`);
for (const w of WAYS) {
  const t = tot[w];
  console.log(`  ${w.padEnd(11)} ${String(t.words).padStart(6)} words | one case ${pc(t.one, t.words)} (right ${pc(t.oneOk, t.one)}) | striped ${pc(t.many, t.words)} (right case among them ${pc(t.manyOk, t.many)}) | ${(t.cases / t.words).toFixed(2)} cases per word; right overall ${pc(t.oneOk + t.manyOk, t.words)}\n              settled from striped: ${t.nw} words, right ${pc(t.nwOk, t.nw)}; right case lost: ${t.lost} words`);
}
for (const x of shown) console.log("   " + x);

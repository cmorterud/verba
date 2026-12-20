#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Reads every Vulgate word the way the popup shows it first (headword, entry, the one-line English it
// prints: "he/she/it may think", "saying", "the contractor (as the subject)") beside the Douay-Rheims English
// of its verse. Needs tools/douay/build.sh's dr.json.     node tools/audit/extract.js [workdir]
//   -> WORK/audit-forms.json  (forms: word -> reading) and WORK/audit-verses.json (verse -> form indexes)
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const WORK = process.argv[2] || "/tmp/douay-work";
const Engine = require(ROOT + "/engine.js"), L = require(ROOT + "/lookup.js"), EN = require(ROOT + "/english.js");
const T = require(ROOT + "/tests/lib/texts.js");
const en = new Engine(require(ROOT + "/data.json"));
L.setEngine(en);
const dr = JSON.parse(fs.readFileSync(path.join(WORK, "dr.json"), "utf8"));
const bible = T.load("bible");
const formIdx = new Map(), forms = [];
function read(w) {
  const n = Engine.norm(w);
  if (formIdx.has(n)) return formIdx.get(n);
  let r = null;
  const gs = L.groupResults(en.analyze(w));
  if (gs.length) {
    const g = gs[0], it = g.items.slice().sort((a, b) => b.score - a.score)[0], e = g.fam || it.e;
    if (e && e.id !== undefined) {
      const hw = g.fam ? en.dictionaryForm(g.fam) : L.headword(it);
      r = { f: n, h: hw.text || L.displayForm(it), pos: e.pos, id: e.id, english: EN.describe(it, en).english, mean: L.cleanMean(e.mean) };
    }
  }
  const i = r ? forms.push(r) - 1 : -1;
  formIdx.set(n, i);
  return i;
}
const verses = [];
bible.books.forEach((b, bi) => {
  const book = dr.order[bi];
  for (const p of b.paras) {
    const t = (dr.b[book] || {})[p.ch]?.[p.v];
    if (!t) continue;
    verses.push({ ref: `${b.entry.code} ${p.k}`, en: t, w: T.words(p.t).map((w) => [w, read(w)]) });
  }
});
fs.writeFileSync(path.join(WORK, "audit-forms.json"), JSON.stringify(forms));
fs.writeFileSync(path.join(WORK, "audit-verses.json"), JSON.stringify(verses));
console.log("verses", verses.length, "distinct forms read", forms.length);

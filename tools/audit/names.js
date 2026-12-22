#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Bible names the popup reads as an unrelated common word: a capitalized Vulgate word whose Douay-Rheims
// verses mostly have a capitalized look-alike (Abner / Abner), but whose first reading is not a name.
//   sh tools/douay/build.sh WORK && node tools/audit/names.js [WORK]
// "low" counts lower-case uses in all four texts: such a word may be a common word at the start of a sentence.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const Engine = require(ROOT + "/engine.js"), L = require(ROOT + "/lookup.js"), English = require(ROOT + "/english.js"), T = require(ROOT + "/tests/lib/texts.js");
const en = new Engine(require(ROOT + "/data.json"));
L.setEngine(en);
const verses = JSON.parse(fs.readFileSync((process.argv[2] || "/tmp/douay-work") + "/aligned.json", "utf8"));

const isCapital = (w) => /^[A-ZÆŒ]/.test(w);

// how often each word is used, in the Bible, elsewhere, and in lower case
const uses = {};
for (const name of T.NAMES) {
  const text = T.load(name);
  const paras = text.books ? text.books.flatMap((b) => b.paras) : text.paras;
  for (const w of paras.flatMap((p) => T.words(p.t))) {
    const k = Engine.norm(w);
    const u = (uses[k] = uses[k] || { w, bible: 0, other: 0, low: 0 });
    u[name === "bible" ? "bible" : "other"]++;
    if (!isCapital(w)) u.low++;
  }
}

// the consonants and vowels of a name with the Latin and Douay spellings made alike (Ezechias / Ezekias)
const skeleton = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")
  .replace(/ph/g, "f").replace(/[ckq]h?/g, "k").replace(/[yj]/g, "i").replace(/th/g, "t").replace(/h/g, "")
  .replace(/ae|oe/g, "e").replace(/v/g, "u").replace(/(.)\1/g, "$1").replace(/z/g, "s");
const shared = (a, b) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};

// for each capitalized word, the English name most like it in each of its verses
const matches = {};
for (const v of verses) {
  const names = [...new Set(v.en.match(/(?<![.?!:]\s|^)\b[A-Z][a-z]+/g) || [])];
  for (const [w] of v.w) {
    if (!isCapital(w)) continue;
    const k = Engine.norm(w), s = skeleton(w);
    const m = (matches[k] = matches[k] || { n: 0, names: {} });
    m.n++;
    let best = null, most = 0;
    for (const name of names) {
      const t = skeleton(name), p = shared(s, t);
      if (p >= Math.max(2, Math.min(s.length, t.length) - 2, Math.max(s.length, t.length) - 3) && p > most) {
        most = p;
        best = name;
      }
    }
    if (best) m.names[best] = (m.names[best] || 0) + 1;
  }
}

const out = [];
for (const [k, m] of Object.entries(matches)) {
  const u = uses[k];
  const [name, n] = Object.entries(m.names).sort((a, b) => b[1] - a[1])[0] || [];
  if (!u || !name || n < m.n * 0.6) continue;
  const groups = L.groupResults(en.analyze(u.w));
  if (!groups.length) continue;
  const r = groups[0].items.slice().sort((a, b) => b.score - a.score)[0];
  const head = (groups[0].fam ? en.dictionaryForm(groups[0].fam) : L.headword(r)).text || "";
  const english = English.describe(r, en).english;
  if (/^[A-Z]/.test(head) || /\b[A-Z][a-z]/.test(english.replace(/^I |O /, ""))) continue; // already a name
  out.push({ u, line: `${u.w} ${u.bible}+${u.other} low ${u.low} => ${name} ${n}/${m.n} | now: ${head.split(",")[0]} = ${english}` });
}
out.sort((a, b) => b.u.bible - a.u.bible);
console.log(`${out.length} words, ${out.reduce((s, x) => s + x.u.bible, 0)} uses in the Bible, ${out.filter((x) => x.u.low).length} also in lower case`);
for (const x of out) console.log(x.line);

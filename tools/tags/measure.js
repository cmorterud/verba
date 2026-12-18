// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// How often the popup's first reading is the one a tagged text says the word has in its
// sentence. Reads the lines tools/tags/ittb_scg.js writes ({book, k, i, w, lemma, upos, feats}).
//
//   node tools/tags/measure.js gold.jsonl [--books 1-1,1-2] [--tags scg/tags] [--show 40]
//
// "first reading" is what the popup shows first (app.js popHTML): the best group's best parse.
// With --tags, the context tags (scg/tags/<book>.json) are applied first, as the page does.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const Engine = require(path.join(ROOT, "engine.js"));
const L = require(path.join(ROOT, "lookup.js"));
const U = require("./ud.js");
const Tags = require(path.join(ROOT, "tags.js"));

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const en = new Engine(require(path.join(ROOT, "data.json")));
L.setEngine(en);

function firstShown(res) {
  const groups = L.groupResults(res);
  if (!groups.length) return null;
  return groups[0].items.slice().sort((a, b) => b.score - a.score)[0];
}

const EN = require(path.join(ROOT, "english.js"));
function seen(r) {
  const d = EN.describe(r, en);
  return (r.u ? r.u.orig : en.dictionaryForm(r.e).text) + "|" + d.english + "|" + d.tags.map((t) => t.label).join(", ");
}

function measure(gold, tagsDir) {
  const st = { words: 0, none: 0, nofit: 0, right: 0, wrongWord: 0, wrongForm: 0 };
  const conf = new Map(), wrong = [];
  const tagCache = new Map();
  for (const g of gold) {
    st.words++;
    let res = en.analyze(g.w);
    if (!res.length) { st.none++; continue; }
    if (tagsDir) {
      if (!tagCache.has(g.book)) { const f = path.join(tagsDir, g.book + ".json"); tagCache.set(g.book, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {}); }
      const t = (tagCache.get(g.book)[g.k] || {})[g.i];
      if (t) res = Tags.apply(en, res, t);
    }
    const { fits } = U.bestFits(en, res, g);
    if (!fits.length) { st.nofit++; continue; }
    const first = firstShown(res);
    // right if the popup's first reading reads the same as one that fits: the same dictionary
    // word, rough translation and grammar labels (quae REL and INDEF, both "which", are one)
    const v = seen(first);
    if (fits.includes(first) || fits.some((f) => seen(f) === v)) { st.right++; continue; }
    const sameWord = fits.some((f) => f.e === first.e && f.u === first.u);
    if (sameWord) st.wrongForm++; else st.wrongWord++;
    const key = U.norm(g.w) + " → " + Tags.sig(en, first) + "  (should be " + Tags.sig(en, fits[0]) + ")";
    conf.set(key, (conf.get(key) || 0) + 1);
    if (wrong.length < 400) wrong.push(g);
  }
  return { st, conf, wrong };
}

if (require.main === module) {
  let gold = fs.readFileSync(args[0], "utf8").trim().split("\n").map(JSON.parse);
  const books = opt("--books");
  if (books) { const set = new Set(books.split(",")); gold = gold.filter((g) => set.has(g.book)); }
  const { st, conf } = measure(gold, opt("--tags"));
  const judged = st.right + st.wrongWord + st.wrongForm;
  const pct = (n) => (100 * n / judged).toFixed(1) + "%";
  console.log(`words ${st.words}; not in dictionary ${st.none}; no reading fits the tag ${st.nofit}; judged ${judged}`);
  console.log(`first reading right ${st.right} (${pct(st.right)}); wrong word ${st.wrongWord} (${pct(st.wrongWord)}); right word, wrong form ${st.wrongForm} (${pct(st.wrongForm)})`);
  const n = Number(opt("--show", 30));
  if (n) for (const [k, c] of [...conf].sort((a, b) => b[1] - a[1]).slice(0, n)) console.log(String(c).padStart(6), k);
}
module.exports = { measure, firstShown };

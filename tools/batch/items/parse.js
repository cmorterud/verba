#!/usr/bin/env node
// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Makes the items files for the `parse` job: sentences sampled from the site's Summa contra Gentiles and
// Summa Theologiae (the Leonine scans' text, as the readers draw it), each with what the rule-based
// breakdown (breakdown.js auto) says about its subjects, verbs and objects, so the batch tool can see
// where a model's parse disagrees with the rules.
//
//   node tools/batch/items/parse.js OUTDIR [--scg 3000] [--summa 3000] [--test 300] [--seed S]
//        [--min-words 5] [--max-words 60] [--books 1-1,1-2] [--readings]
//
// --readings adds to each item `readings`: one line per word, the reading the popup shows first for it in its
// sentence (case, number, gender, tense...; tools/batch/readings.js). The parse job then gives them to the
// model as input (prompt version 3), so it decides structure only. The sampled sentences are the same with or
// without the flag.
//
// writes OUTDIR/items.json       the sentences to parse (training pool)
//        OUTDIR/test-set.json    --test sentences (half from each text), set aside: never in items.json
//        OUTDIR/test-sheet.txt   the test set as numbered words, for a hand-check
// A sentence is chosen by a hash of its address and --seed, so the same command makes the same files, and
// the test set is drawn first: whatever --scg and --summa ask for, no test sentence is in items.json.
// Sentences are those breakdown.js finds (full stops, colons, semicolons, question marks). Pieces that are not
// whole sentences are dropped before sampling, and counted in the output: one that begins with a lowercase
// letter (cut from the middle of a sentence at a colon or semicolon), one whose first word is not a word
// (a number, a stray mark), or one outside --min-words/--max-words.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const H = require("../../breakdown/harness.js");
const R = require("../readings.js");
const B = require(path.join(H.ROOT, "breakdown.js"));
const T = require(path.join(H.ROOT, "tests", "lib", "texts.js"));

const hash01 = (s) => crypto.createHash("sha256").update(s).digest().readUInt32BE(0) / 4294967296;
const TEXTS = ["scg", "summa"];
// a whole sentence starts with a capital letter; pieces after a colon or semicolon start in lowercase
const startsSentence = (w) => /^\p{Lu}[\p{L}]*$/u.test(w);

// every sentence of a text, cheaply (words and stops only, no dictionary): [{ id, src, book, k, t, lo, hi }]
function enumerate(text, { minWords, maxWords, books }, dropped = {}) {
  const out = [];
  const drop = (why) => { dropped[why] = (dropped[why] || 0) + 1; };
  for (const b of T.load(text).books) {
    if (books && !books.includes(b.id)) continue;
    for (const p of b.paras) {
      const { words, punct } = H.paraWords(p.t);
      for (let i = 0; i < words.length;) {
        const [lo, hi] = B.sentenceSpan(punct, i);
        const n = hi - lo + 1;
        if (n < minWords || n > maxWords) drop("length");
        else if (!startsSentence(words[lo])) drop(/^\p{Ll}/u.test(words[lo]) ? "starts-lowercase" : "starts-not-a-word");
        else out.push({ id: `${text} ${b.id} ${p.k} ${lo}`, src: text, book: b.id, k: p.k, t: p.t, lo, hi });
        i = hi + 1;
      }
    }
  }
  return out;
}

// the items for chosen sentences: the words, the stops, and the rules' roles
function toItems(chosen, { readings = false } = {}) {
  const cache = new Map(), items = [];
  for (const c of chosen) {
    const key = `${c.src} ${c.book} ${c.k}`;
    if (!cache.has(key)) cache.set(key, H.sentences(c.src, c.book, c.k, c.t));
    const para = cache.get(key), o = para.out.find((x) => x.lo === c.lo && x.hi === c.hi);
    const words = para.words.slice(c.lo, c.hi + 1), punct = para.punct.slice(c.lo, c.hi + 1);
    const abs = H.roles(o.s), baseline = {};
    for (const [i, r] of Object.entries(abs)) if (i >= c.lo && i <= c.hi) baseline[i - c.lo] = r;
    items.push({ id: c.id, src: c.src, book: c.book, k: c.k, w: [c.lo, c.hi], words, punct, text: words.map((w, i) => w + (punct[i] === "," || (punct[i] === "." && i === words.length - 1) ? punct[i] : "")).join(" "), baseline, ...(readings ? { readings: para.readings.slice(c.lo, c.hi + 1).map((rs) => R.describe(rs[0])) } : {}) });
  }
  return items;
}

function sample(opt) {
  const o = { minWords: 5, maxWords: 60, seed: "verba", scg: 3000, summa: 3000, test: 300, ...opt };
  for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
  const train = [], test = [], counts = {};
  for (const name of TEXTS) {
    const dropped = {};
    const all = enumerate(name, { minWords: o.minWords ?? 5, maxWords: o.maxWords ?? 60, books: o.books }, dropped);
    const byScore = (salt) => all.slice().sort((a, b) => hash01(`${salt}|${o.seed}|${a.id}`) - hash01(`${salt}|${o.seed}|${b.id}`));
    const nTest = Math.floor(o.test / 2) + (name === "scg" ? o.test % 2 : 0);
    const t = byScore("test").slice(0, nTest), isTest = new Set(t.map((x) => x.id));
    const tr = byScore("train").filter((x) => !isTest.has(x.id)).slice(0, o[name]);
    test.push(...t); train.push(...tr);
    counts[name] = { sentences: all.length, dropped, train: tr.length, test: t.length };
  }
  return { train: toItems(train, { readings: !!o.readings }), test: toItems(test, { readings: !!o.readings }), counts };
}

const sheet = (items) => items.map((it, j) => `#${j + 1}  ${it.id}\n${it.text}\n` + it.words.map((w, i) => `  ${i} ${w}`).join("\n") + "\n").join("\n");

if (require.main === module) {
  const argv = process.argv.slice(2), pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) { if (argv[i] === "--readings") opt.readings = true; else if (argv[i].startsWith("--")) { opt[argv[i].slice(2)] = argv[i + 1]; i++; } else pos.push(argv[i]); }
  if (!pos[0]) { console.log("usage: node tools/batch/items/parse.js OUTDIR [--scg 3000] [--summa 3000] [--test 300] [--seed S] [--min-words 5] [--max-words 60] [--books 1-1,1-2] [--readings]"); process.exit(1); }
  const num = (k) => (opt[k] != null ? Number(opt[k]) : undefined);
  const r = sample({ scg: num("scg"), summa: num("summa"), test: num("test"), minWords: num("min-words"), maxWords: num("max-words"), seed: opt.seed, books: opt.books ? opt.books.split(",") : undefined, readings: opt.readings });
  fs.mkdirSync(pos[0], { recursive: true });
  fs.writeFileSync(path.join(pos[0], "items.json"), JSON.stringify(r.train) + "\n");
  fs.writeFileSync(path.join(pos[0], "test-set.json"), JSON.stringify(r.test) + "\n");
  fs.writeFileSync(path.join(pos[0], "test-sheet.txt"), sheet(r.test));
  console.log(JSON.stringify(r.counts), `-> ${pos[0]}/items.json (${r.train.length}), test-set.json (${r.test.length})`);
}
module.exports = { sample, enumerate, toItems, sheet };

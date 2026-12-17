// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The places where the second scan of tome XIII (Summa contra Gentiles I-II) reads a word of
// Thomas's text differently, for review on the page images.
//
// Input: the word-by-word cross-check of aquinas-scg against aquinas-copies-more
// (tools/aquinas/compare_copies.py; crosscheck-copies-more-vs-scg.json.gz), and the site text
// (scg/, tools/aquinas/scg.py build). Every disagreement whose first-scan word is in Thomas's
// text is paired word for word with the second scan's reading. Kept for review: where our
// reading is not Latin (the dictionary can't parse it and the work doesn't print it 5 times)
// and the second scan reads a Latin word (both parsed and printed 5 times or more), the same
// test as the Summa's review (PR 25).
//
// usage: node tools/aquinas/scg_disputes.js <crosscheck.json(.gz)> > disputes.json
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const ROOT = path.join(__dirname, "..", "..");
const Engine = require(path.join(ROOT, "engine.js"));
const en = new Engine(JSON.parse(fs.readFileSync(path.join(ROOT, "data.json"), "utf8")));
const memo = new Map();
const parses = (w) => { if (!memo.has(w)) memo.set(w, en.analyze(w).length > 0); return memo.get(w); };

let raw = fs.readFileSync(process.argv[2]);
if (process.argv[2].endsWith(".gz")) raw = zlib.gunzipSync(raw);
const cross = JSON.parse(raw);
const itemsB = cross.b.volumes;

// the site's words, by their place on the first scan
const idx = JSON.parse(fs.readFileSync(path.join(ROOT, "scg", "index.json")));
const freq = new Map();
const place = new Map(); // "leaf:x0:y0" -> {word, book, ch, key, i}
for (const b of idx.books) for (const [c] of b.chs) {
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, "scg", String(b.n), c + ".json")));
  const map = JSON.parse(fs.readFileSync(path.join(ROOT, "scg", "scan", "aquinas-scg", `${b.n}-${c}.json`))).words;
  d.paras.forEach((t, k) => {
    const ws = t.match(/[\p{L}]+/gu) || [];
    ws.forEach((w, i) => {
      freq.set(w, (freq.get(w) || 0) + 1);
      const e = map[`p${k + 1}`][i];
      if (e && !e[6]) place.set(`${e[0]}:${e[1]}:${e[2]}`, { word: w, book: b.n, ch: c, key: `p${k + 1}`, i, bbox: e.slice(1, 5) });
    });
  });
}
const known = (w) => (freq.get(w) || 0) >= 5;
const latin = (w) => known(w) || parses(w);

const out = [];
for (const d of cross.differences) {
  if (d.op !== "replace" || d.tomus !== 13) continue;
  const a = d.a.split(" "), bw = d.b.split(" ");
  if (a.length !== bw.length) continue; // only one-for-one readings
  a.forEach((wa, k) => {
    const site = place.get(`${d.leaf_a}:${d.bbox_a[k][0]}:${d.bbox_a[k][1]}`);
    if (!site) return; // not Thomas's text (commentary, notes)
    const b = (bw[k].match(/[\p{L}]+/gu) || []).join("");
    if (!b || b.toLowerCase() === site.word.toLowerCase()) return;
    if (latin(site.word) || !(known(b) && parses(b))) return;
    const volB = Math.floor(d.leaf_b / 10000);
    out.push({ leaf: d.leaf_a, bbox: site.bbox, ocr: site.word, copy2: b, book: site.book, ch: site.ch,
      key: site.key, i: site.i, item_b: itemsB[volB], leaf_b: d.leaf_b, bbox_b: d.bbox_b[k] });
  });
}
process.stdout.write(JSON.stringify(out) + "\n");
console.error(`${out.length} places to review`);

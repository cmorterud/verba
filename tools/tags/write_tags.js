// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Write a text's context tags (tags.js) from tagged words: for each word whose popup would not
// show the tagged reading first, the signature of that reading.
//
//   node tools/tags/write_tags.js words.jsonl scg/tags [--books 1-1,1-2] [--review sources/tags/scg-review.json]
//   node tools/tags/write_tags.js words.jsonl confessions/tags --careful
//
// words.jsonl: {book, k, i, w, lemma, upos, feats} or {book, k, i, w, sig} lines (tools/tags/ittb_scg.js, or a parser's
// output, or both merged with a review; see tools/tags/README.md). Replaces the files of the
// books it has words for. A review file ({"<book> <k> <i>": {w, sig, by}}) overrides single
// words with a reviewer's reading (sig null: none of the readings is right, so no tag).
// --careful: only the tags careful.js trusts over the dictionary, for texts with no review (Confessions, Bible).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const Engine = require(path.join(ROOT, "engine.js"));
const L = require(path.join(ROOT, "lookup.js"));
const Tags = require(path.join(ROOT, "tags.js"));
const U = require("./ud.js");
const { firstShown } = require("./measure.js");
const { careful } = require("./careful.js");

const [src, out, ...rest] = process.argv.slice(2);
const bi = rest.indexOf("--books");
const only = bi >= 0 ? new Set(rest[bi + 1].split(",")) : null;
const isCareful = rest.includes("--careful");
const ri = rest.indexOf("--review");
const review = ri >= 0 ? JSON.parse(fs.readFileSync(rest[ri + 1], "utf8")) : {};
const en = new Engine(require(path.join(ROOT, "data.json")));
L.setEngine(en);

const files = new Map();
let n = 0, tagged = 0;
for (const line of fs.readFileSync(src, "utf8").trim().split("\n")) {
  const g = JSON.parse(line);
  if (only && !only.has(g.book)) continue;
  if (!files.has(g.book)) files.set(g.book, {});
  n++;
  const res = en.analyze(g.w);
  if (!res.length) continue;
  if (isCareful) {
    const tag = careful(en, res, g);
    if (tag) { const f = files.get(g.book); (f[g.k] = f[g.k] || {})[g.i] = tag; tagged++; }
    continue;
  }
  // a tagger's line names its reading (sig); a treebank's line is matched to one
  const fix = review[`${g.book} ${g.k} ${g.i}`];
  if (fix && fix.w !== g.w) throw new Error(`review: ${g.book} ${g.k} ${g.i} is ${g.w}, not ${fix.w}`);
  if (fix && !fix.sig) continue; // the reviewer found no right reading: leave the dictionary's order
  if (fix) g.sig = fix.sig;
  const fits = g.sig ? res.filter((r) => Tags.sig(en, r) === g.sig) : U.bestFits(en, res, g).fits;
  if (fix && !fits.length) throw new Error(`review: no reading of ${g.w} is ${fix.sig}`);
  if (!fits.length || fits.includes(firstShown(res))) continue;
  const f = files.get(g.book);
  (f[g.k] = f[g.k] || {})[g.i] = Tags.sig(en, fits[0]);
  tagged++;
}
fs.mkdirSync(out, { recursive: true });
let bytes = 0;
for (const [book, t] of files) {
  const s = JSON.stringify(t);
  bytes += s.length;
  fs.writeFileSync(path.join(out, book + ".json"), s + "\n");
}
// the page asks only for the Bible books listed here
if (path.resolve(out) === path.join(ROOT, "bible", "tags")) {
  const ids = fs.readdirSync(out).filter((f) => f !== "index.json" && f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
  fs.writeFileSync(path.join(out, "index.json"), JSON.stringify(ids) + "\n");
}
console.log(`${files.size} files, ${n} words, ${tagged} tagged (${(100 * tagged / n).toFixed(1)}%), ${(bytes / 1024).toFixed(0)} KB`);

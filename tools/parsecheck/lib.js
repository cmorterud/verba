// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Loading for the parse checker: Vulgate verses as the reader draws them, every dictionary reading of a word
// (no context tags: the checker asks what a word CAN be), and the model parses (bible/parse/<book>.json, or a
// merged verba-parse-vulgate-1 file from tools/batch, plain or gzipped).
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const H = require("../breakdown/harness.js");
const B = require(path.join(H.ROOT, "breakdown.js"));
const E = require(path.join(H.ROOT, "english.js"));
const T = require(path.join(H.ROOT, "tests", "lib", "texts.js"));

const cache = new Map();
// every reading the dictionary gives a word form ([] when it knows none)
function allReadings(w) {
  if (!cache.has(w)) {
    let rs = [];
    try { rs = B.readings(H.en, E, H.en.analyze(w)); } catch (e) { rs = []; }
    cache.set(w, rs);
  }
  return cache.get(w);
}
let bibleCache = null;
// { "<book> <c>:<v>": { words, punct } }
function verses() {
  if (bibleCache) return bibleCache;
  bibleCache = new Map();
  for (const b of T.load("bible").books) for (const p of b.paras) bibleCache.set(b.id + " " + p.k, p.t);
  return bibleCache;
}
const wordsCache = new Map();
function verseWords(key) {
  if (!wordsCache.has(key)) { const t = verses().get(key); wordsCache.set(key, t == null ? null : H.paraWords(t)); }
  return wordsCache.get(key);
}
// model parses as { "<book> <c>:<v>": [{ w:[lo,hi], t:[[head,rel,pos]...], s? }] }
function loadParses(src) {
  const out = {};
  if (!src || fs.statSync(src).isDirectory()) {
    const dir = src || path.join(H.ROOT, "bible", "parse");
    const ids = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
    for (const b of ids) for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(path.join(dir, b + ".json"), "utf8")))) out[b + " " + k] = v;
    return out;
  }
  let raw = fs.readFileSync(src);
  if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw);
  const P = JSON.parse(raw);
  if (P.format !== "verba-parse-vulgate-1") throw new Error(src + ": not a verba-parse-vulgate-1 file");
  for (const [key, pieces] of Object.entries(P.verses)) out[key] = pieces.map((p) => ({ w: p.w, t: p.tokens, ...(p.sure ? {} : { s: 0 }) }));
  return out;
}
module.exports = { ROOT: H.ROOT, B, allReadings, verseWords, loadParses };

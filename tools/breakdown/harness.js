// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// Runs the rule-based breakdown (breakdown.js auto) over a paragraph the way the page does:
// the words as the reader draws them, each word's readings with the context tag applied.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");
const Engine = require(path.join(ROOT, "engine.js"));
const E = require(path.join(ROOT, "english.js"));
const Lk = require(path.join(ROOT, "lookup.js"));
const S = require(path.join(ROOT, "site.js"));
const B = require(path.join(ROOT, "breakdown.js"));
const Tags = require(path.join(ROOT, "tags.js"));
const en = new Engine(JSON.parse(fs.readFileSync(path.join(ROOT, "data.json"), "utf8")));
Lk.setEngine(en);

const tagFiles = new Map();
function tagsFor(text, book) {
  const f = path.join(ROOT, text, "tags", book + ".json");
  const key = text + "/" + book;
  if (!tagFiles.has(key)) tagFiles.set(key, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {});
  return tagFiles.get(key);
}
// words and punctuation of a paragraph's text, as app.js paraWords makes them
function paraWords(t) {
  const parts = S.verseHTML(Engine.norm, t, false)[0].split(/<span class="w[^"]*">([^<]*)<\/span>/);
  const words = [], punct = [];
  for (let k = 1; k < parts.length; k += 2) {
    words.push(parts[k]);
    const after = parts[k + 1].replace(/<[^>]+>/g, "");
    punct.push(/[.;:?!]/.test(after) ? "." : /,/.test(after) ? "," : "");
  }
  if (punct.length) punct[punct.length - 1] = ".";
  return { words, punct };
}
// every sentence of a paragraph, worked out: [{ lo, hi, s }]
function sentences(text, book, k, t, opts = {}) {
  const { words, punct } = paraWords(t);
  const tags = opts.tags === false ? {} : (tagsFor(text, book)[k] || {});
  const all = words.map((w, i) => {
    let res = en.analyze(w);
    if (tags[i]) res = Tags.apply(en, res, tags[i]);
    return B.readings(en, E, res);
  });
  const out = [];
  for (let i = 0; i < words.length;) {
    const [lo, hi] = B.sentenceSpan(punct, i);
    out.push({ lo, hi, s: B.auto(words, all, punct, lo, hi) });
    i = hi + 1;
  }
  return { words, punct, out, readings: all };
}
// word roles of a worked-out sentence: { index: "S"|"V"|"O"|"C"|"L" }, and its clause count
function roles(s) {
  const r = {};
  for (const c of s.clauses) for (const [i, x] of Object.entries(c.roles)) r[+i] = x;
  return r;
}
module.exports = { ROOT, en, paraWords, sentences, roles, tagsFor };

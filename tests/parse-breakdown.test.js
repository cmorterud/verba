// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The machine parses shown as sentence breakdowns (bible/parse/, breakdown.js fromParse): each
// piece lines up with the words of its verse, and its breakdown covers every word once.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const T = require("./lib/texts.js");
const B = require(path.join(T.ROOT, "breakdown.js"));
for (const text of ["bible", "confessions"]) test(`parse breakdowns: every ${text} piece fits its paragraph and every word sits in one clause`, () => {
  const dir = path.join(T.ROOT, text, "parse");
  const books = new Map(T.load(text).books.map((b) => [String(b.id), b]));
  const index = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json");
  assert.deepStrictEqual(files.map((f) => f.slice(0, -5)).sort(), index.slice().sort(), "index.json lists every parse file");
  const bad = [];
  for (const f of files) {
    const id = f.slice(0, -5), book = books.get(id);
    if (!book) { bad.push(`${f}: no such book`); continue; }
    const file = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    for (const [k, pieces] of Object.entries(file)) {
      const p = book.paras.find((x) => x.k === k);
      if (!p) { bad.push(`${id} ${k}: no such verse`); continue; }
      const words = T.words(p.t);
      for (const piece of pieces) {
        const at = `${id} ${k} ${piece.w}`;
        const s = B.fromParse(piece, words);
        if (!s) { bad.push(`${at}: does not fit the verse's ${words.length} words`); continue; }
        const seen = new Set();
        for (const c of s.clauses) for (const i of c.w) { if (seen.has(i)) bad.push(`${at}: word ${i} twice`); seen.add(i); }
        for (let i = piece.w[0]; i <= piece.w[1]; i++) if (!seen.has(i)) bad.push(`${at}: word ${i} in no clause`);
        if (s.clauses[0].parent) bad.push(`${at}: first clause has a parent`);
        B.html(s, words, 1);
        B.html(s, words, 0);
      }
    }
  }
  assert.deepStrictEqual(bad.slice(0, 20), []);
});

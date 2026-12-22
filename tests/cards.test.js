// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The flashcard deck (wordlist.json, tools/wordlist.js) and its scheduling (cards.js).
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const fs = require("fs");

const ROOT = path.resolve(__dirname, "..");
const list = JSON.parse(fs.readFileSync(path.join(ROOT, "wordlist.json"), "utf8"));
const C = require(path.join(ROOT, "cards.js"));

test("the deck: 500 words, most frequent first, each with a meaning", () => {
  assert.strictEqual(list.length, 500);
  const seen = new Set();
  list.forEach((x, i) => {
    assert.ok(x.h && x.g && x.p && x.f.length, `card ${i + 1} (${x.h}) is incomplete`);
    assert.ok(!/[\[\]]|\s[,;]/.test(x.g) && x.g.length <= 80, `card ${i + 1} (${x.h}): untidy meaning "${x.g}"`);
    assert.ok(!seen.has(x.h), `${x.h} twice`);
    seen.add(x.h);
    if (i) assert.ok(list[i - 1].n >= x.n, `${x.h} is out of order`);
  });
});

test("the deck teaches the Church sense first", () => {
  const g = (h) => list.find((x) => x.h.split(",")[0] === h).g;
  assert.match(g("dominus"), /^the Lord/);
  assert.match(g("Deus"), /^God/);
  assert.match(g("cum"), /with/);
});

test("scheduling: new words come in order, a miss comes back, a hit rests", () => {
  const t0 = 1e12, st = { w: {} };
  assert.deepStrictEqual(C.pick(st, 500, t0), { i: 0, fresh: true });
  C.grade(st, 0, true, t0);
  assert.deepStrictEqual(C.pick(st, 500, t0), { i: 1, fresh: true }); // word 0 rests ten minutes
  C.grade(st, 1, false, t0);
  assert.deepStrictEqual(C.pick(st, 500, t0), { i: 2, fresh: true });
  assert.deepStrictEqual(C.pick(st, 500, t0 + 61e3), { i: 1, fresh: false }); // missed: back after a minute
  assert.deepStrictEqual(C.pick(st, 500, t0 + 11 * 60e3), { i: 1, fresh: false }); // both due: the longer overdue first
  C.grade(st, 1, true, t0 + 11 * 60e3);
  assert.deepStrictEqual(C.pick(st, 500, t0 + 11 * 60e3), { i: 0, fresh: false });
});

test("scheduling: boxes rise on hits, drop to 0 on a miss, and the deck can run out", () => {
  const st = { w: {} };
  for (let k = 0; k < 6; k++) C.grade(st, 0, true, 0);
  assert.strictEqual(st.w[0][0], C.WAIT.length - 1); // top box, no further
  assert.strictEqual(C.stats(st, 5, 0).learned, 1);
  C.grade(st, 0, false, 0);
  assert.strictEqual(st.w[0][0], 0);
  const all = { w: { 0: [4, 1e13], 1: [4, 1e13] } };
  assert.strictEqual(C.pick(all, 2, 0), null);
});

test("scheduling: saved words come before the list's next new word, after reviews that are due", () => {
  const st = { w: {} }, saved = ["s:pascua, pascuae", 7];
  assert.deepStrictEqual(C.pick(st, 500, 0, saved), { i: "s:pascua, pascuae", fresh: true });
  C.grade(st, "s:pascua, pascuae", false, 0);
  assert.deepStrictEqual(C.pick(st, 500, 1, saved), { i: 7, fresh: true });   // a saved word that is on the list
  C.grade(st, 7, true, 1);
  assert.deepStrictEqual(C.pick(st, 500, 2, saved), { i: 0, fresh: true });
  assert.deepStrictEqual(C.pick(st, 500, 61e3, saved), { i: "s:pascua, pascuae", fresh: false });
});

test("examples.json: each example is a real Vulgate verse that holds its word, read as its headword", () => {
  const ex = JSON.parse(fs.readFileSync(path.join(ROOT, "examples.json"), "utf8"));
  const T = require("./lib/texts.js"), WL = require("../tools/wordlist.js");
  const verses = new Map();
  for (const b of T.load("bible").books) for (const p of b.paras) verses.set(`${b.entry.code} ${p.k}`, p.t.replace(/[\[\]]/g, "").replace(/\s*\/\s*/g, " ").replace(/\s+/g, " ").trim());
  const heads = new Set(list.map((x) => x.h));
  assert.ok(Object.keys(ex).length > 400);
  for (const [h, x] of Object.entries(ex)) {
    assert.ok(heads.has(h), h + " is on the word list");
    assert.strictEqual(verses.get(x.r), x.t, h + ": " + x.r + " reads as given");
    assert.ok(x.t.includes(x.w), h + ": the verse holds " + x.w);
    assert.strictEqual(WL.headOf(x.w).text, h, x.w + " is read as " + h);
  }
});

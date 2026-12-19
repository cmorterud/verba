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

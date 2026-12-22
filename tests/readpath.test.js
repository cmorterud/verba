// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The reading path (readpath.json, tools/readpath.js) and the plain functions of start.js.
// (That readpath.json is what the Bible text gives today is checked by tools/generate.js --check.)
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const T = require("./lib/texts.js");
const P = T.readJSON("readpath.json"), V = require("../start.js");
const { sentences } = require("../tools/readpath.js");

test("ranking: every chapter of the Bible is there once, ranked or set aside as a list of names", () => {
  const want = T.load("bible").books.flatMap((b) => b.data.ch.map((_, i) => `${b.id}-${i + 1}`)).sort();
  assert.deepStrictEqual([...P.all, ...P.names].sort(), want);
});
test("path: five equal steps, no chapter twice, in the order of the ranking, each with its size and subject", () => {
  assert.strictEqual(P.steps.length, 5);
  assert.strictEqual(V.ABOUT.length, 5);
  const flat = P.steps.flat(), at = flat.map((x) => P.all.indexOf(x[0]));
  assert.strictEqual(flat.length, 40);
  for (const s of P.steps) assert.strictEqual(s.length, 8);
  at.forEach((n, i) => assert.ok(n >= 0 && (i === 0 || n > at[i - 1]), `${flat[i][0]} is out of order`));
  for (const [k, about, words, list] of flat) assert.ok(about && words > 0 && list > 0 && list <= 100, k);
});
test("ranking: agrees with what readers of the Vulgate find easy (John) and hard (2 Maccabees, Wisdom)", () => {
  const avg = (b) => { const v = P.all.map((k, i) => (k.startsWith(b + "-") ? i : -1)).filter((i) => i >= 0); return v.reduce((x, y) => x + y) / v.length / P.all.length; };
  assert.ok(avg("jo") < 0.25, `John ${avg("jo")}`);
  for (const b of ["2mcc", "sap"]) assert.ok(avg(b) > 0.75, `${b} ${avg(b)}`);
});
test("sentences end at a stop, colon or semicolon, not at a comma or a verse", () => {
  assert.deepStrictEqual(sentences([[1, "[In principio, erat/ verbum: et"], [2, "Deus erat.]"]]), [["In", "principio", "erat", "verbum"], ["et", "Deus", "erat"]]);
});
test("next: the first unread chapter, or the next one after the chapter being read", () => {
  const keys = P.steps.flat().map((x) => x[0]);
  assert.strictEqual(V.next(P, new Set()), keys[0]);
  assert.strictEqual(V.next(P, new Set([keys[0], keys[2]])), keys[1]);
  assert.strictEqual(V.next(P, new Set([keys[4]]), keys[4]), keys[5]);
  assert.strictEqual(V.next(P, new Set([keys[39]]), keys[39]), keys[0], "after the last, back to one skipped");
  assert.strictEqual(V.next(P, new Set(keys), keys[3]), null);
  assert.deepStrictEqual(V.place(P, keys[9]), { step: 2, i: 2, of: 8 });
  assert.strictEqual(V.place(P, "gn-5"), null);
});

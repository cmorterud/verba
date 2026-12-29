// The items of the `confessions` batch job (tools/batch/items/confessions.js).
"use strict";
const test = require("node:test"), assert = require("node:assert");
const { build, spans } = require("../tools/batch/items/confessions.js");
const JOBS = require("../tools/batch/jobs/index.js");

test("sentences end at full stops; scraps stay with their neighbour", () => {
  assert.deepStrictEqual(spans(["", "", "", ".", "", "", "", "."]), [[0, 3], [4, 7]]);
  assert.deepStrictEqual(spans(["", "", "", ".", "."]), [[0, 4]]);
  assert.deepStrictEqual(spans(["", "", "", ";", "", "", "", "."], 6), [[0, 3], [4, 7]]);
});

test("every word of the Confessions is in exactly one item, and the trial is not paid for twice", () => {
  const { trial, rest } = build();
  const next = new Map();
  for (const x of [...trial, ...rest].sort((a, b) => a.book - b.book || a.k.localeCompare(b.k) || a.w[0] - b.w[0])) {
    const key = x.book + " " + x.k;
    assert.strictEqual(x.w[0], next.get(key) || 0, x.id);
    assert.strictEqual(x.w[1] - x.w[0] + 1, x.words.length);
    assert.ok(x.words.length <= 45);
    next.set(key, x.w[1] + 1);
  }
  const paid = new Set(trial.map((x) => x.book + " " + x.k));
  assert.ok(trial.length >= 200 && trial.length < 300);
  assert.ok(!rest.some((x) => paid.has(x.book + " " + x.k)));
  assert.match(JOBS.confessions.system, /Augustine/);
  assert.doesNotMatch(JOBS.confessions.system, /Summa/);
});

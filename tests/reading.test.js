// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// What a reader of the four texts trips over (tests/lib/reading.js): words left broken at a line
// end, in two pieces, printed twice, or that the popup can't look up. The texts already have some;
// tests/known-issues.json ("reading") counts them per book, question and chapter, and a change
// fails only where it adds to them. `node tests/reading-report.js` lists every one of them.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const R = require("./lib/reading.js");
const K = require("./known-issues.js");
const T = require("./lib/texts.js");

const found = R.readingIssues();
const { worse, better } = K.compare("reading", found, R.CHECKS);

for (const check of Object.keys(R.CHECKS)) {
  test(`reading: no new "${check}" problems`, () => {
    const w = worse.filter((x) => x.startsWith(check + ", "));
    assert.ok(!w.length, K.report(R.CHECKS, check, w));
  });
}
test("reading: fixed problems are taken off tests/known-issues.json", (t) => {
  if (better.length) t.diagnostic(`fewer problems than tests/known-issues.json counts; run node tests/known-issues.js --update:\n  ${better.join("\n  ")}`);
});

// the checks themselves, on made-up paragraphs, so a change to them can't quietly stop finding things
test("reading: the checks find what they are meant to and pass clean Latin", () => {
  const fake = (t) => ({ name: "x", books: [{ id: "1", paras: [{ k: "1", t }] }] });
  const run = (t) => {
    const orig = T.load;
    T.load = () => fake(t);
    try { return R.readingIssues(["x"]); } finally { T.load = orig; }
  };
  const kinds = (t) => Object.keys(run(t)).sort();
  assert.deepStrictEqual(kinds("In principio erat verbum, et verbum erat apud Deum."), []);
  assert.deepStrictEqual(kinds("Amen amen dico vobis."), ["doubled-word"]); // in the Gospels, and counted
  assert.deepStrictEqual(kinds("ut sum- mitate montis"), ["hyphen-left", "split-word", "unknown-word"]);
  assert.deepStrictEqual(kinds("dicendum quod pec catum est"), ["split-word"]);
  assert.deepStrictEqual(kinds("ut dicit in tellectus"), ["split-word", "unknown-word"]);
  assert.deepStrictEqual(kinds("Ad guartum dicendum"), ["unknown-word"]);
  // numerals and proper names are not flagged
  assert.deepStrictEqual(kinds("ut dicitur cap. xiv et Ammon et Moab"), []);
});

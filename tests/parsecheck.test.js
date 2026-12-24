// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// The deterministic parse checks (parsecheck.js): right parses of plain sentences pass, and
// each kind of grammar break is caught.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const L = require("../tools/parsecheck/lib.js");
const R = require("../parsecheck.js");

// tokens as "word head rel POS" lines, head = word index or -1
function run(spec) {
  const rows = spec.trim().split("\n").map((l) => l.trim().split(/\s+/));
  const words = rows.map((r) => r[0]);
  const tokens = rows.map((r) => [+r[1], r[2], r[3]]);
  return R.check(tokens, words, words.map(L.allReadings)).filter((f) => !f.soft).map((f) => f.rule);
}

test("parse checks: right parses pass", () => {
  assert.deepStrictEqual(run(`
    Deus 1 nsubj NOUN
    amat -1 root VERB
    hominem 1 obj NOUN`), []);
  assert.deepStrictEqual(run(`
    In 1 case ADP
    principio 2 obl NOUN
    erat -1 root AUX
    verbum 2 nsubj NOUN`), []);
  // an accusative subject of an infinitive, and an ablative absolute
  assert.deepStrictEqual(run(`
    credo -1 root VERB
    Deum 3 nsubj NOUN
    esse 3 cop AUX
    bonum 0 ccomp ADJ`), []);
  assert.deepStrictEqual(run(`
    relictis 2 advcl:abs VERB
    retibus 0 nsubj NOUN
    secuti -1 root VERB
    sunt 2 aux VERB
    eum 2 obj PRON`), []);
});

test("parse checks: grammar breaks are flagged", () => {
  assert.deepStrictEqual(run(`
    Deus 1 obj NOUN
    amat -1 root VERB
    hominem 1 nsubj NOUN`), ["obj-case", "subj-case"]);
  assert.deepStrictEqual(run(`
    venit -1 root VERB
    ad 2 case ADP
    Deo 0 obl NOUN`), ["prep-case"]);
  assert.deepStrictEqual(run(`
    discipuli 1 nsubj NOUN
    venit -1 root VERB`), ["agree-verb"]);
  assert.deepStrictEqual(run(`
    vidit -1 root VERB
    stellam 0 obj NOUN
    magnum 1 amod ADJ`), ["agree-mod"]);
  assert.deepStrictEqual(run(`
    Petrus 1 nsubj PROPN
    dixit -1 root VERB
    Ioannes 1 nsubj PROPN`), ["two-subj"]);
});

test("parse checks: the breakdown panel counts what the rules also found, and warns", () => {
  const B = L.B;
  const words = ["Deus", "amat", "hominem"];
  const s = B.fromParse({ w: [0, 2], t: [[1, "nsubj", "NOUN"], [-1, "root", "VERB"], [1, "obj", "NOUN"]] }, words);
  const auto = { clauses: [{ roles: { 0: "S", 1: "V", 2: "S" } }] };
  B.verify(s, [auto], [{ i: 2, msg: "test" }]);
  assert.deepStrictEqual(s.verify.so, [0, 2]);
  assert.deepStrictEqual(s.verify.ok, [0]);
  const h = B.html(s, words, 0);
  assert.match(h, /1 of 2 subjects and objects/);
  // the warning sits on the part it is about, its reason folded away
  const part = B.html(s, words, 1);
  assert.match(part, /This part may be wrong/);
  assert.match(part, /<details class="bdmore">.*Why it may be wrong: test/);
  assert.match(part, /class="bw rO vbad"/);
});

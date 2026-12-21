// Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
// casectx.js: the sentence settles a word's case (Revelation 1:1 "quam dedit illi Deus": illi is dative).
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const L = require("../tools/parsecheck/lib.js");
const H = require("../tools/breakdown/harness.js");
const M = require("../marks.js");
const CC = require("../casectx.js");
M.setEngine(H.en);

function want(spec) {
  const rows = spec.trim().split("\n").map((l) => l.trim().split(/\s+/));
  const words = rows.map((r) => r[0]);
  return { words, w: CC.resolveParse(rows.map((r) => [+r[1], r[2], r[3]]), words, words.map(L.allReadings)) };
}
const cases = (words, w, i) => M.describe(words[i], H.en, { nb: ["", ""], want: w[i] }).cases;

test("casectx: an indirect object is dative, not nominative plural", () => {
  const { words, w } = want(`
    quam 1 obj PRON
    dedit -1 root VERB
    illi 1 iobj PRON
    Deus 1 nsubj NOUN`);
  assert.deepStrictEqual(M.describe("illi", H.en).cases.includes("NOM"), true);   // alone it could be either
  assert.deepStrictEqual(cases(words, w, 2), ["DAT"]);
  assert.deepStrictEqual(cases(words, w, 3), ["NOM"]);
});
test("casectx: the subject agrees with its verb; the object is accusative", () => {
  const { words, w } = want(`
    Deus 1 nsubj NOUN
    amat -1 root VERB
    hominem 1 obj NOUN`);
  assert.deepStrictEqual(cases(words, w, 0), ["NOM"]);
  assert.deepStrictEqual(cases(words, w, 2), ["ACC"]);
});
test("casectx: an adjective takes its noun's case; a vocative is named", () => {
  const { words, w } = want(`
    Magister 1 vocative NOUN
    audi -1 root VERB
    verbum 1 obj NOUN
    bonum 2 amod ADJ`);
  assert.deepStrictEqual(cases(words, w, 0), ["VOC"]);
  assert.deepStrictEqual(cases(words, w, 3), ["ACC"]);
});
test("casectx: when the sentence's answer fits no reading, the marks stay as they were", () => {
  const { words, w } = want(`
    rosae 1 obj NOUN
    amo -1 root VERB`);
  assert.deepStrictEqual(cases(words, w, 0), M.describe("rosae", H.en).cases);
});

test("casectx: a word that goes with a vocative is vocative too (fratres mei)", () => {
  const { words, w } = want(`
    existimate -1 root VERB
    fratres 0 vocative NOUN
    mei 1 det DET`);
  assert.deepStrictEqual(cases(words, w, 1), ["VOC"]);
  assert.deepStrictEqual(cases(words, w, 2), ["VOC"]);
});
test("marks: existimate / laudate are commands (verbs), not vocative participles", () => {
  for (const x of ["existimate", "laudate"]) {
    const d = M.describe(x, H.en);
    assert.strictEqual(d.verb, true, x);
  }
  // the sentence may still call a participle form a vocative
  assert.deepStrictEqual(M.describe("dilecte", H.en).cases.includes("VOC"), true);
});

test("casectx: a pronoun the parse calls a modifier is a genitive (James 1:5 \"si quis vestrum\", not vester's nominative)", () => {
  const { words, w } = want(`
    Si 2 mark SCONJ
    quis 2 nsubj PRON
    indiget -1 root VERB
    vestrum 1 nmod PRON`);
  assert.deepStrictEqual(cases(words, w, 3), ["GEN"]);
});

test("marks: a personal pronoun (vestrum \"of you\") does not 'go with a noun'", () => {
  const d = M.describe("vestrum", H.en, { nb: ["", ""], want: { c: ["GEN"], n: ["P"] } });
  assert.ok(!d.agr && !d.need);
  assert.ok(M.describe("ille", H.en, { nb: ["", ""] }).agr);   // a demonstrative does
});

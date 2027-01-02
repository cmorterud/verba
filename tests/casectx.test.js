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
  return { words, w: CC.resolveParse(rows.map((r) => [+r[1], r[2], r[3], ...r.slice(4)]), words, words.map(L.allReadings)) };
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

// The popup's choice of reading (rescore): what the parse says the word is moves its reading to the front.
const EN2 = require("../english.js"), LK = require("../lookup.js");
const parses = L.loadParses(null);
function heading(key, word) {
  const { words } = L.verseWords(key), i = words.indexOf(word);
  const p = parses[key].find((x) => i >= x.w[0] && i <= x.w[1]), k = i - p.w[0];
  const ws = words.slice(p.w[0], p.w[1] + 1), rs = ws.map(L.allReadings);
  const wants = CC.resolveParse(p.t, ws, rs);
  LK.setEngine(H.en);
  const g = LK.groupResults(CC.rescore(H.en.analyze(word), p.t[k][2], CC.prepWant(p.t, ws, rs, wants, k) || wants[k]));
  return g.filter((x) => x.best >= g[0].best - 22).map((x) => EN2.describe(x.items.slice().sort((a, b) => b.score - a.score)[0], H.en).english);
}
for (const [key, word, english] of [
  ["1thes 1:9", "vero", "true"],                                // Deo vivo et vero
  ["ps 2:9", "Reges", "you will rule"],                         // Reges eos in virga ferrea
  ["jo 1:14", "in", "in"], ["rom 8:28", "in", "into"],          // in nobis; cooperantur in bonum
  ["1thes 1:9", "Ipsi", "themselves"],
])
  test(`casectx: ${word} in ${key} is "${english}"`, () => assert.deepStrictEqual(heading(key, word), [english]));
test("casectx: a word the parse can't place keeps the dictionary's order", () => {
  const res = H.en.analyze("vero");
  assert.strictEqual(CC.rescore(res, "X", null), res);
});
test("rescore: quae as a neuter plural object is \"which\", not \"any things\" (mandata quae ego praecipio vobis)", () => {
  const EN = require("../english.js"), LK = require("../lookup.js"), H = require("../tools/breakdown/harness.js");
  LK.setEngine(H.en);
  const top = (res) => EN.describe(LK.groupResults(res)[0].items.slice().sort((x, y) => y.score - x.score)[0], H.en).english;
  for (const w of ["quae", "quæ"]) assert.match(top(require("../casectx.js").rescore(H.en.analyze(w), "PRON", { c: ["ACC"], n: ["P"] })), /^which/);
});
test("cælum is heaven, with no offer of \"the chisel\" (Gn 1:1)", () => {
  const LK = require("../lookup.js"); LK.setEngine(H.en);
  const g = LK.groupResults(H.en.analyze("cælum")), near = g.filter((x) => x.best >= g[0].best - 22);
  assert.ok(near.every((x) => x.items.every((r) => /^heaven/.test(r.e.mean))), near.map((x) => x.items[0].e.mean).join(" / "));
});
test("casectx: what someone is, or is called, is nominative; a sentence with no verb has a nominative", () => {
  let x = want(`
    cum 1 mark SCONJ
    Gentes -1 advcl NOUN
    essetis 1 cop AUX`);
  assert.deepStrictEqual(M.describe("Gentes", H.en).cases.length > 1, true);
  assert.ok(!cases(x.words, x.w, 1).includes("ACC"));
  x = want(`
    filii 1 xcomp NOUN
    vocabuntur -1 root VERB`);
  assert.deepStrictEqual(cases(x.words, x.w, 0), ["NOM"]);
  x = want(`
    Initium -1 root NOUN
    nomen 0 nsubj NOUN`);
  assert.ok(!cases(x.words, x.w, 0).includes("ACC"));
  assert.ok(!cases(x.words, x.w, 1).includes("ACC"));
});
test("casectx: a corrected parse can name a word's case", () => {
  const { words, w } = want(`
    Sagittæ 1 parataxis NOUN NOM
    cadent -1 root VERB`);
  assert.deepStrictEqual(cases(words, w, 0), ["NOM"]);
});
